import { languageExtensions } from '@/features/files/fileLanguages'
import { t } from '@/app/i18n'

export const languageOptions = () => [
  { value: '', label: t('自动识别') },
  { value: 'Markdown', label: 'Markdown', divider: true },
  { value: 'Text', label: t('纯文本') },
  ...Object.keys(languageExtensions)
    .filter((name) => name !== 'Markdown')
    .sort((a, b) => a.localeCompare(b, 'en'))
    .map((name, index) => ({ value: name, label: name, divider: index === 0 })),
]
