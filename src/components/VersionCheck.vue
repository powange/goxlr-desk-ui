<template>
  <div v-if="hasVersion()" class="version">
    GoXLR Desk v{{ getVersion() }}
    <template v-if="outdated()">
      <!-- Windows: installed from here. Elsewhere: the release's page -->
      <span v-if="canInstall()"> - <button ref="installButton" type="button" class="link" @click="askInstall">
        {{ $t('message.versionCheck.installUpdate', { version: latestVersion() }) }}</button></span>
      <span v-else> - <a :href="releasePage()" target="_blank">{{ $t('message.versionCheck.updateAvailable') }}</a></span>
    </template>
    <span v-if="firmware_different()"> - <span class="click" @click="$emit('firmware-click')">{{ $t('message.versionCheck.firmwareDirectionAvailable', { direction: getFirmwareDirectionLabel() }) }}</span></span>
  </div>
  <div v-if="updateProgress() !== undefined" class="update-state" role="status">{{ updateProgress() }}</div>
  <div v-if="updateError() !== undefined" class="update-state error" role="alert">
    {{ $t('message.versionCheck.updateFailed', { error: updateError() }) }}
  </div>
  <div v-if="incompatibleDriver()" class="warning-wrap">
      <a class="warning" href="https://utility.frostycoolslug.com/update-site/drivers/TC-Helicon_GoXLR_Driver_5.68.zip" target="_blank">
        {{ $t('message.versionCheck.incompatibleDriver') }}
      </a>
  </div>

  <Teleport to="body">
    <AccessibleModal ref="installModal" id="appUpdateInstall">
      <template v-slot:title>{{ $t('message.versionCheck.installTitle', { version: latestVersion() }) }}</template>
      <p class="install-text">{{ $t('message.versionCheck.installText') }}</p>
      <p class="install-text"><a :href="releasePage()" target="_blank">{{ $t('message.versionCheck.changes') }}</a></p>
      <template v-slot:footer>
        <ModalButton @click="install">{{ $t('message.versionCheck.install') }}</ModalButton>
        <ModalButton ref="installCancel" @click="$refs.installModal.closeModal()">{{ $t('message.modalButtons.cancel') }}</ModalButton>
      </template>
    </AccessibleModal>
  </Teleport>
</template>

<script>
import {store} from "@/store";
import {driverPreVOD, firmwareSupportsMix2, hasDriverVersion, isDeviceMini, versionEqualTo, versionNewerOrEqualTo} from "@/util/util";
import AccessibleModal from "@/components/design/modal/AccessibleModal.vue";
import ModalButton from "@/components/design/modal/ModalButton.vue";
import {websocket} from "@/util/sockets";

export default {
  name: "VersionCheck",
  emits: ["firmware-click"],
  components: {AccessibleModal, ModalButton},

  data: function () {
    return {
      version: undefined,
      release_path: "#",
    }
  },

  methods: {
    getLatest() {
      fetch(this.getPath())
          .then(response => {
            if (response.status !== 200) {
              return undefined;
            }
            return response.json()
          })
          .then(data => {
            if (data === undefined) {
              return;
            }
            fetch(data[0].url)
                .then(response => response.json())
                .then(data => {
                  this.version = data.tag_name.substring(1);
                  this.release_path = data.html_url;
                })
          });
    },

    // The daemon checks for updates itself (since 1.0.2): its answer, when it has one
    appUpdate() {
      const config = store.getConfig();
      return (config === undefined || config === null) ? undefined : config.app_update;
    },

    latestVersion() {
      const update = this.appUpdate();
      if (update !== undefined && update.latest !== null) {
        return update.latest.version;
      }
      return this.version;
    },

    releasePage() {
      const update = this.appUpdate();
      if (update !== undefined && update.latest !== null && update.latest.page) {
        return update.latest.page;
      }
      return this.release_path;
    },

    canInstall() {
      const update = this.appUpdate();
      return update !== undefined && update.supported && update.latest !== null && update.latest.newer
          && !this.isBusy();
    },

    isBusy() {
      const state = this.appUpdate() === undefined ? undefined : this.appUpdate().state;
      return state === "Installing" || (state !== undefined && state !== null && state.Downloading !== undefined);
    },

    updateProgress() {
      const update = this.appUpdate();
      if (update === undefined) return undefined;
      if (update.state === "Installing") {
        return this.$t('message.versionCheck.installing');
      }
      if (update.state !== null && typeof update.state === "object" && update.state.Downloading !== undefined) {
        return this.$t('message.versionCheck.downloading', { progress: update.state.Downloading });
      }
      return undefined;
    },

    updateError() {
      const update = this.appUpdate();
      if (update !== undefined && update.state !== null && typeof update.state === "object" && update.state.Failed !== undefined) {
        return update.state.Failed;
      }
      return undefined;
    },

    askInstall() {
      this.$refs.installModal.openModal(this.$refs.installCancel, this.$refs.installButton);
    },

    install() {
      this.$refs.installModal.closeModal();
      websocket.send_daemon_command("InstallAppUpdate").catch((error) => {
        store.setAccessibilityNotification("assertive", this.$t('message.versionCheck.updateFailed', {
          error: (error && error.Error) ? error.Error : String(error)
        }));
      });
    },

    hasVersion() {
      return (store.daemonVersion() !== undefined);
    },

    getVersion() {
      return store.daemonVersion();
    },

    getFirmwareVersion() {
      if (store.getActiveDevice() === undefined) {
        return false;
      }

      if (store.getConfig() === undefined) {
        return false;
      }

      if (store.getConfig().latest_firmware !== undefined && store.getConfig().latest_firmware !== null) {
        let latest = isDeviceMini() ? store.getConfig().latest_firmware.Mini : store.getConfig().latest_firmware.Full;
        if (latest === undefined || latest === null) {
          return false;
        }

        return latest.version.join(".");
      }
      return true;
    },

    outdated() {
      if (store.daemonVersion() === undefined) {
        return false;
      }
      // The daemon's answer: only a newer version is an update
      const update = this.appUpdate();
      if (update !== undefined && update.latest !== null) {
        return update.latest.newer;
      }
      return this.isOutdated(store.daemonVersion(), this.version);
    },

    firmware_different() {
      if (store.getActiveDevice() === undefined) {
        return false;
      }

      if (store.getConfig() === null || store.getConfig() === undefined) {
        return false;
      }

      if (store.getConfig().latest_firmware !== undefined && store.getConfig().latest_firmware !== null) {
        let latest = isDeviceMini() ? store.getConfig().latest_firmware.Mini : store.getConfig().latest_firmware.Full;
        if (latest === undefined || latest === null) {
          return false;
        }
        latest = latest.version;

        let current = store.getActiveDevice().hardware.versions.firmware;
        return !versionEqualTo(latest, current);
      }

      // Fail Safe if versions are missing..
      return false;
    },

    firmware_direction() {
      if (store.getActiveDevice() === undefined) {
        return false;
      }

      if (store.getConfig() === null || store.getConfig() === undefined) {
        return false;
      }

      if (store.getConfig().latest_firmware !== undefined && store.getConfig().latest_firmware !== null) {
        let latest = isDeviceMini() ? store.getConfig().latest_firmware.Mini : store.getConfig().latest_firmware.Full;
        if (latest === undefined || latest === null) {
          return false;
        }
        latest = latest.version;

        let current = store.getActiveDevice().hardware.versions.firmware;
        if (versionNewerOrEqualTo(latest, current)) {
          return "update"
        } else {
          return "downgrade"
        }
      }

      return "unknown";
    },

    getFirmwareDirectionLabel() {
      const direction = this.firmware_direction();
      if (!direction) {
        return "";
      }

      return this.$t(`message.versionCheck.firmwareDirections.${direction}`);
    },

    incompatibleDriver() {
      return driverPreVOD() && firmwareSupportsMix2() && hasDriverVersion();
    },

    getPath() {
      return "https://api.github.com/repos/powange/goxlr-desk/releases";
    },

    isOutdated(base_version, match_version) {
      if (match_version === undefined) {
        // If we can't map the current version, assume they match to avoid bugging the user.
        return false;
      }

      let base = base_version.split(".");
      let match = match_version.split(".");

      // This isn't perfect, but it doesn't need to be. If the util is reporting a different version from github, there
      // has likely been an update, we'll deal with edge cases separately..
      if (base[0] !== match[0]) {
        return true;
      }

      if (base[1] !== match[1]) {
        return true;
      }

      if (base[2] !== undefined) {
        if (match[2] !== undefined) {
          if (base[2] !== match[2]) {
            return true;
          }
        } else {
          return true;
        }
      }

      if (base[3] !== undefined) {
        if (match[3] !== undefined) {
          if (base[3] !== match[3]) {
            return true;
          }
        } else {
          return true;
        }
      }
      return false;
    }
  },

  mounted() {
    this.getLatest();
  }
}
</script>

<style scoped>
/* In the side menu, under the connected device */
.version {
  margin-top: 6px;
  font-size: 11px;
  color: var(--c-muted);
}

.version a,
.version span.click {
  color: var(--c-accent);
  cursor: pointer;
  text-decoration: underline;
}

.version button.link {
  padding: 0;
  border: 0;
  background: none;
  font: inherit;
  color: var(--c-accent);
  cursor: pointer;
  text-decoration: underline;
}

.update-state {
  margin-top: 4px;
  font-size: 11px;
  color: var(--c-muted);
}

.update-state.error {
  color: var(--c-danger);
}

.install-text {
  margin: 0 0 8px;
}

.warning-wrap {
  margin-top: 8px;
}

.warning {
  display: block;
  padding: 6px 8px;
  border: 1px solid var(--c-danger);
  border-radius: 6px;
  background-color: var(--c-danger-bg);
  color: var(--c-text);
  font-size: 11px;
  font-weight: 600;
  text-decoration: none;
}
</style>
