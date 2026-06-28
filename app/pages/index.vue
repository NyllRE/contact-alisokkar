<script setup lang="ts">
import { contacts } from '~/data/contacts'
</script>

<template>
  <div>
    <ClientOnly>
      <SceneComposer />
    </ClientOnly>

    <main class="lab-viewport">
      <a
        v-for="c in contacts"
        :key="c.id"
        :href="c.url"
        class="lab-text"
        :data-lab-object="c.id"
        target="_blank"
        rel="noopener noreferrer"
      >
        {{ c.label }}
      </a>
    </main>
  </div>
</template>

<style scoped>
.lab-viewport {
  position: fixed;
  inset: 0;
  overflow: hidden;
  background: transparent;
  z-index: 1;
  pointer-events: none;
  touch-action: none;
}

.lab-text {
  opacity: 0;
  position: absolute;
  pointer-events: none;
}
</style>
