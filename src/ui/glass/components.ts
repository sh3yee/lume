import { defineAsyncComponent, h } from 'vue'
import { glassEnabled } from '@/app/preferences/useInterfaceStyle'

const ReactSurface = defineAsyncComponent(() => import('./GlassSurface.vue'))
export const GlassSurface = () => (glassEnabled.value ? h(ReactSurface) : null)
export const InspectorTabs = defineAsyncComponent(() => import('./InspectorTabs.vue'))
export const GlassSegmentedTabs = defineAsyncComponent(() => import('./GlassSegmentedTabs.vue'))
export const TitleBarGlassMenu = defineAsyncComponent(() => import('./TitleBarGlassMenu.vue'))
export const GlassActionButton = defineAsyncComponent(() => import('./GlassActionButton.vue'))
export const GlassButton = defineAsyncComponent(() => import('./GlassButton.vue'))
export const GlassSwitch = defineAsyncComponent(() => import('./GlassSwitch.vue'))
