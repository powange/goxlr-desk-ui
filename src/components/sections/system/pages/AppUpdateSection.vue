<template>
  <AccessibleModal inline id="app_update_section">
    <template v-slot:title>{{ $t('message.system.pages.appUpdate.title') }}</template>

    <div class="settings-page">
      <SettingsCard>
        <div class="up-status">
          <span class="up-icon" :class="state()" aria-hidden="true">
            <font-awesome-icon :icon="state() === 'available' ? 'fa-solid fa-arrow-up' : (state() === 'unknown' ? 'fa-solid fa-question' : 'fa-solid fa-check')"/>
          </span>
          <div role="status">
            <div class="up-headline">
              {{ $t(`message.system.pages.appUpdate.state.${state()}`, { version: latestVersion() }) }}
            </div>
            <div class="up-sub">
              <template v-if="progress() !== undefined">
                {{ progress().step === 'installing'
                  ? $t('message.versionCheck.installing')
                  : $t('message.versionCheck.downloading', { progress: progress().progress }) }}
              </template>
              <span v-else-if="error() !== undefined" class="up-error">{{ $t('message.versionCheck.updateFailed', { error: error() }) }}</span>
              <template v-else-if="checking">{{ $t('message.system.pages.appUpdate.checking') }}</template>
            </div>
          </div>
        </div>
        <dl class="up-versions">
          <div><dt>{{ $t('message.system.pages.appUpdate.installed') }}</dt><dd>{{ installedVersion() }}</dd></div>
          <div><dt>{{ $t('message.system.pages.appUpdate.latest') }}</dt><dd>{{ latestVersion() || '—' }}</dd></div>
        </dl>
      </SettingsCard>

      <SettingsCard>
        <div class="up-actions">
          <span class="up-hint">{{ $t('message.system.pages.appUpdate.hint') }}</span>
          <a v-if="releasePage()" class="settings-action" :href="releasePage()" target="_blank" rel="noopener">
            {{ $t('message.system.pages.appUpdate.releasePage') }}
          </a>
          <button ref="checkButton" type="button" class="settings-action" :disabled="checking || busy()" @click="check">
            {{ $t('message.system.pages.appUpdate.check') }}
          </button>
          <button v-if="canInstall()" ref="installButton" type="button" class="settings-action primary" @click="askInstall">
            {{ $t('message.versionCheck.installUpdate', { version: latestVersion() }) }}
          </button>
        </div>
      </SettingsCard>
    </div>
  </AccessibleModal>

  <Teleport to="body">
    <AccessibleModal ref="installModal" id="appUpdateInstallPage">
      <template v-slot:title>{{ $t('message.versionCheck.installTitle', { version: latestVersion() }) }}</template>
      <p class="install-text">{{ $t('message.versionCheck.installText') }}</p>
      <template v-slot:footer>
        <ModalButton @click="install">{{ $t('message.versionCheck.install') }}</ModalButton>
        <ModalButton ref="installCancel" @click="$refs.installModal.closeModal()">{{ $t('message.modalButtons.cancel') }}</ModalButton>
      </template>
    </AccessibleModal>
  </Teleport>
</template>

<script>
import AccessibleModal from "@/components/design/modal/AccessibleModal.vue";
import ModalButton from "@/components/design/modal/ModalButton.vue";
import SettingsCard from "@/components/sections/system/settings/SettingsCard.vue";
import {store} from "@/store";
import {
  canInstallUpdate, checkForUpdate, getAppUpdate, getLatestRelease, getUpdateError, getUpdateProgress,
  installUpdate, isUpdateBusy
} from "@/util/appUpdate";

// GoXLR Desk's own version: what's installed, the latest release, checking and installing
export default {
  name: "AppUpdateSection",
  components: {AccessibleModal, ModalButton, SettingsCard},

  data() {
    return {
      checking: false,
      checkTimer: undefined,
    };
  },

  computed: {
    latestKey() {
      const latest = getLatestRelease();
      return latest === undefined ? "" : `${latest.version}/${latest.newer}`;
    },
  },

  watch: {
    // The daemon answered the check
    latestKey() {
      this.stopChecking();
    },
  },

  methods: {
    installedVersion() {
      return store.daemonVersion() || "—";
    },

    latestVersion() {
      const latest = getLatestRelease();
      return latest === undefined ? undefined : latest.version;
    },

    releasePage() {
      const latest = getLatestRelease();
      return latest === undefined ? undefined : latest.page;
    },

    // 'available', 'current' or 'unknown' (not checked yet, offline, or an older daemon)
    state() {
      const latest = getLatestRelease();
      if (getAppUpdate() === undefined || latest === undefined) return "unknown";
      return latest.newer ? "available" : "current";
    },

    canInstall() {
      return canInstallUpdate();
    },

    busy() {
      return isUpdateBusy();
    },

    progress() {
      return getUpdateProgress();
    },

    error() {
      return getUpdateError();
    },

    check() {
      this.checking = true;
      clearTimeout(this.checkTimer);
      // The same answer as before doesn't change the status: stop waiting after a while
      this.checkTimer = setTimeout(() => this.stopChecking(), 8000);
      checkForUpdate().catch(() => this.stopChecking());
    },

    stopChecking() {
      clearTimeout(this.checkTimer);
      this.checking = false;
    },

    askInstall() {
      this.$refs.installModal.openModal(this.$refs.installCancel, this.$refs.installButton);
    },

    install() {
      this.$refs.installModal.closeModal();
      installUpdate().catch((error) => {
        store.setAccessibilityNotification("assertive", this.$t('message.versionCheck.updateFailed', {
          error: (error && error.Error) ? error.Error : String(error)
        }));
      });
    },
  },

  beforeUnmount() {
    clearTimeout(this.checkTimer);
  },
};
</script>

<style scoped>
.up-status {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px;
}

.up-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex: none;
  border-radius: 50%;
  background-color: color-mix(in srgb, var(--c-ok) 18%, transparent);
  color: var(--c-ok);
  font-size: 18px;
}

.up-icon.available {
  background-color: var(--c-accent-dim);
  color: var(--c-accent-light);
}

.up-icon.unknown {
  background-color: var(--c-raised);
  color: var(--c-muted);
}

.up-headline {
  font-size: 17px;
  font-weight: 600;
  color: var(--c-text);
}

.up-sub {
  min-height: 1.2em;
  color: var(--c-muted);
}

.up-error {
  color: var(--c-danger);
}

.up-versions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin: 0;
}

.up-versions div {
  padding: 14px 20px;
  border-left: 1px solid var(--c-line);
}

.up-versions div:first-child {
  border-left: none;
}

.up-versions dt {
  font-size: 12px;
  color: var(--c-muted);
}

.up-versions dd {
  margin: 0;
  font-family: var(--f-mono);
  font-size: 15px;
  color: var(--c-text);
}

.up-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  padding: 16px 20px;
}

.up-hint {
  flex: 1 1 260px;
  color: var(--c-muted);
  font-size: 12.5px;
}

.install-text {
  margin: 0 0 8px;
}
</style>
