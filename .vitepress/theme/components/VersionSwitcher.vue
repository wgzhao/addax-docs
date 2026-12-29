<script setup lang="ts">
import { computed } from 'vue'
import { useData } from 'vitepress'
import type { PropsInterface } from '@viteplus/versions/components/version-switcher.component'
import { useVersionSwitcher } from '@viteplus/versions/components/version-switcher.component'
import VPFlyout from 'vitepress/dist/client/theme-default/components/VPFlyout.vue'
import VPMenuLink from 'vitepress/dist/client/theme-default/components/VPMenuLink.vue'

const props = defineProps<PropsInterface>()

const { localeIndex } = useData()

const {
  isOpen,
  toggle,
  activeVersionText,
  availableVersions,
  createVersionMenuItem,
  shouldShowCurrentVersion,
} = useVersionSwitcher(props)

// Always expose the legacy Java 6.x site even while docs/archive/ is empty on next.
const stableItem = computed(() => ({
  text: '6.x (Java)',
  link: localeIndex.value === 'en' ? 'https://addax.wgzhao.com/en/' : 'https://addax.wgzhao.com/',
}))
</script>

<template>
  <!-- Desktop flyout -->
  <VPFlyout
    v-if="!screenMenu"
    class="VPVersionSwitcher"
    icon="vpi-versioning"
    :button="activeVersionText || props.versioningPlugin.currentVersion"
    :label="label ?? 'Switch Version'"
  >
    <ul class="items">
      <VPMenuLink
        v-if="shouldShowCurrentVersion"
        :item="createVersionMenuItem(props.versioningPlugin.currentVersion)"
      />
      <VPMenuLink
        v-for="version in availableVersions"
        :key="version"
        :item="createVersionMenuItem(version)"
      />
      <VPMenuLink :item="stableItem" />
    </ul>
  </VPFlyout>

  <!-- Mobile dropdown -->
  <div v-else class="VPScreenVersionSwitcher" :class="{ open: isOpen }">
    <button
      class="button"
      type="button"
      aria-controls="navbar-group-version"
      :aria-expanded="isOpen"
      @click="toggle"
    >
      <span class="button-text">
        <span class="vpi-versioning icon" />
        {{ label ?? 'Switch Version' }}
      </span>
      <span class="vpi-plus button-icon" />
    </button>

    <ul id="navbar-group-version" class="items">
      <VPMenuLink :item="createVersionMenuItem(props.versioningPlugin.currentVersion)" />
      <VPMenuLink
        v-for="version in props.versioningPlugin.versions"
        :key="version"
        :item="createVersionMenuItem(version)"
      />
      <VPMenuLink :item="stableItem" />
    </ul>
  </div>
</template>

<style scoped src="@viteplus/versions/components/styles/scoped.css"></style>
<style src="@viteplus/versions/components/styles/version-switcher.css"></style>
