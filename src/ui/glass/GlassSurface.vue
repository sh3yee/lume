<script setup lang="ts">
import { createElement } from 'react'
import { GlassLayer } from '../../../vendor/liquid-glass/glass-layer'
import { useReactRoot } from './useReactRoot'

/**
 * Crystal-clear WebGL Liquid Glass backing for compact overlays floating over
 * scrolling document content (selection toolbar, find/replace, jump, drop toast).
 */
useReactRoot(() =>
  createElement(GlassLayer, {
    material: 'clear',
    swell: false,
    blur: 9,
    tint: 0.36,
    restHeight: 40,
    optics: {
      bendMode: 'bezel',
      bendDepth: 0.22,
      refraction: 1.25,
      rimShine: 0.56,
      dispersion: 0.2,
      saturation: 1.28,
      reflection: 0.78,
      caustic: 0.2,
      shadow: 0.48,
      shadowFlush: true,
      borderColor: '#ffffff',
      borderAlpha: 0.48,
      borderWidth: 1,
      outlineColor: '#000000',
      outlineAlpha: 0.07,
      dark: {
        tint: 0.54,
        tintColor: '#222225',
        borderColor: '#ffffff',
        borderAlpha: 0.16,
        outlineColor: '#000000',
        outlineAlpha: 0.42,
      },
    },
  }),
)
</script>

<template>
  <div ref="host" class="lume-glass-layer" data-glass-host aria-hidden="true"></div>
</template>

<style>
.lume-glass-layer {
  position: absolute;
  inset: 0;
  z-index: -1;
  border-radius: inherit;
  pointer-events: none;
}

/* Preserve the CSS frosted fallback until the first successful WebGL frame. */
:root[data-interface-style='glass'] [data-glass-skip]:has(> .lume-glass-layer[data-glass-ready]) {
  background: transparent;
  border-color: transparent;
  box-shadow: none;
  backdrop-filter: none;
  -webkit-backdrop-filter: none;
}
</style>
