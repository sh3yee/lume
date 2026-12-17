use rusqlite::{params, Connection, OptionalExtension};
use serde::Deserialize;
use serde_json::{json, Value};
use std::sync::Mutex;
use tauri::{AppHandle, Manager};

#[derive(Default)]
pub struct Notebook(Mutex<Option<Connection>>);

#[derive(Deserialize)]
pub struct Entry {
    id: String,
    meta: String,
    content: Option<String>,
    from_content: bool,
    baseline: Option<String>,
    reuse: bool,
    title: String,
    updated: i64,
}

#[derive(Deserialize)]
#[serde(tag = "type", rename_all = "camelCase")]
pub enum Operation {
    Load,
    Commit {
        view: String,
        entries: Vec<Entry>,
        removed: Vec<String>,
        archive: Vec<String>,
    },
    List {
        query: String,
        offset: u32,
    },
    Read {
        id: String,
    },
    Rename {
        id: String,
        title: String,
    },
    Delete {
        id: String,
    },
}

fn connect(app: &AppHandle) -> Result<Connection, Box<dyn std::error::Error>> {
    let dir = app.path().app_data_dir()?;
    std::fs::create_dir_all(&dir)?;
    let conn = Connection::open(dir.join("notebook.sqlite3"))?;
    conn.execute_batch(
        "PRAGMA journal_mode=WAL;
        PRAGMA synchronous=FULL;
        CREATE TABLE IF NOT EXISTS session(id INTEGER PRIMARY KEY, view TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS entries(
          id TEXT PRIMARY KEY, meta TEXT NOT NULL, content TEXT NOT NULL,
          baseline TEXT, title TEXT NOT NULL, updated INTEGER NOT NULL, archived INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS drafts ON entries(archived, updated DESC, id, title);",
    )?;
    Ok(conn)
}

fn entry(row: &rusqlite::Row<'_>) -> rusqlite::Result<Value> {
    Ok(
        json!({"meta":row.get::<_,String>(0)?, "content":row.get::<_,String>(1)?,
        "baseline":row.get::<_,Option<String>>(2)?, "title":row.get::<_,String>(3)?,
        "updated":row.get::<_,i64>(4)?}),
    )
}

fn execute(conn: &mut Connection, op: Operation) -> rusqlite::Result<Value> {
    match op {
        Operation::Load => {
            let view: Option<String> = conn
                .query_row("SELECT view FROM session WHERE id=1", [], |r| r.get(0))
                .optional()?;
            let mut stmt = conn.prepare(
                "SELECT meta,content,baseline,title,updated FROM entries WHERE archived=0",
            )?;
            let entries = stmt.query_map([], entry)?.collect::<Result<Vec<_>, _>>()?;
            let mut result = json!({"view":view});
            result["entries"] = Value::Array(entries);
            Ok(result)
        }
        Operation::Commit {
            view,
            entries,
            removed,
            archive,
        } => {
            let tx = conn.transaction()?;
            for e in entries {
                // 新条目必须携带正文。已有条目可复用上次提交的正文或磁盘基准。
                if e.content.is_none() || e.reuse || e.from_content {
                    let count = tx.execute(
                        "UPDATE entries SET meta=?2,content=coalesce(?3,content),
                        baseline=CASE WHEN ?8 THEN content WHEN ?7 THEN baseline ELSE ?4 END,
                        title=?5,updated=?6,archived=0 WHERE id=?1",
                        params![
                            e.id,
                            e.meta,
                            e.content,
                            e.baseline,
                            e.title,
                            e.updated,
                            e.reuse,
                            e.from_content
                        ],
                    )?;
                    if count != 1 {
                        return Err(rusqlite::Error::QueryReturnedNoRows);
                    }
                } else {
                    tx.execute(
                        "INSERT INTO entries VALUES (?1,?2,?3,?4,?5,?6,0)
                         ON CONFLICT(id) DO UPDATE SET meta=?2,content=?3,baseline=?4,
                         title=?5,updated=?6,archived=0",
                        params![e.id, e.meta, e.content, e.baseline, e.title, e.updated],
                    )?;
                }
            }
            for id in archive {
                if tx.execute(
                    "UPDATE entries SET archived=1 WHERE id=?1 AND archived=0",
                    [id],
                )? != 1
                {
                    return Err(rusqlite::Error::QueryReturnedNoRows);
                }
            }
            for id in removed {
                tx.execute("DELETE FROM entries WHERE id=?1 AND archived=0", [id])?;
            }
            tx.execute("INSERT OR REPLACE INTO session VALUES(1,?1)", [view])?;
            tx.commit()?;
            Ok(Value::Null)
        }
        Operation::List { query, offset } => {
            let mut stmt = conn.prepare(
                "SELECT id,title,updated FROM entries WHERE archived=1
                AND (?1='' OR instr(lower(title),lower(?1)) OR instr(lower(content),lower(?1)))
                ORDER BY updated DESC,id LIMIT 51 OFFSET ?2",
            )?;
            let items = stmt.query_map(params![query,offset],|r|Ok(json!({
                "id":r.get::<_,String>(0)?, "title":r.get::<_,String>(1)?, "updated":r.get::<_,i64>(2)?
            })))?.collect::<Result<Vec<_>,_>>()?;
            Ok(Value::Array(items))
        }
        Operation::Read { id } => conn.query_row(
            "SELECT meta,content,baseline,title,updated FROM entries WHERE id=?1 AND archived=1",
            [id],
            entry,
        ),
        Operation::Rename { id, title } => {
            conn.execute(
                "UPDATE entries SET title=?1 WHERE id=?2 AND archived=1",
                params![title, id],
            )?;
            Ok(Value::Null)
        }
        Operation::Delete { id } => {
            conn.execute("DELETE FROM entries WHERE id=?1 AND archived=1", [id])?;
            Ok(Value::Null)
        }
    }
}

#[tauri::command]
pub async fn lume_notebook(app: AppHandle, operation: Operation) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        // WAL 读连接独立执行正文搜索，避免阻塞会话提交。
        if matches!(&operation, Operation::List{query,..} if !query.is_empty()) {
            let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
            let mut reader = Connection::open_with_flags(
                dir.join("notebook.sqlite3"),
                rusqlite::OpenFlags::SQLITE_OPEN_READ_ONLY,
            )
            .map_err(|e| e.to_string())?;
            return execute(&mut reader, operation).map_err(|e| e.to_string());
        }
        let state = app.state::<Notebook>();
        let mut guard = state.0.lock().map_err(|e| e.to_string())?;
        if guard.is_none() {
            *guard = Some(connect(&app).map_err(|e| e.to_string())?);
        }
        execute(guard.as_mut().unwrap(), operation).map_err(|e| e.to_string())
    })
    .await
    .map_err(|e| e.to_string())?
}
