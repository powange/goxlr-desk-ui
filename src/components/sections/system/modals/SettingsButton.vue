<template>
  <div>
    <BigButton
        v-if="!inline && store.getConfig() !== undefined"
        id="settings_button"
        ref="button"
        :title="$t('message.system.settingsButton')"
        @button-clicked="$refs.modal.openModal(undefined, $refs.button)"
    >
      <font-awesome-icon icon="fa-solid fa-gear"/>
    </BigButton>
    <AccessibleModal :inline="inline"
        width="630px"
        ref="modal"
        id="about_modal"
        :show_footer="false"
    >
      <template v-slot:title>{{ $t('message.system.settingsButton') }}</template>

      <div class="settings-page" role="region" :aria-label="$t('message.system.settings.settingsRegionAccessibility')">
        <p class="page-intro">{{ $t('message.system.pages.settings.intro') }}</p>

        <SettingsCard :title="$t('message.system.pages.settings.startup')">
          <BooleanSetting :label="$t('message.system.settings.autoStart')" :enabled="isAutostart()"
                          :help="$t('message.system.pages.settings.autoStartHelp')"
                          @change="setAutoStart" :description="$t('message.system.settings.autoStartAccessibility')"/>
          <BooleanSetting :label="$t('message.system.settings.showOnLaunch')" :enabled="isShowUi()"
                          :help="$t('message.system.pages.settings.showOnLaunchHelp')"
                          @change="setShowUi" :description="$t('message.system.settings.showOnLaunchAccessibility')"/>
          <BooleanSetting :label="$t('message.system.pages.settings.showTray')" :enabled="isShowIcon()" restart
                          :help="$t('message.system.pages.settings.showTrayHelp')"
                          @change="setShowIcon" :description="$t('message.system.settings.showTrayAccessibility')"/>
          <ListSetting :value="getUIHandler()" :options="getUIHandlerKeys()"
                       :help="$t('message.system.pages.settings.uiHandlerHelp')"
                       :description="$t('message.system.settings.uiHandler')"
                       :label="$t('message.system.settings.uiHandler')" @change="setUIHandler"/>
          <ListSetting :value="getCurrentLanguage()" :options="getLanguageKeys()"
                       :description="$t('message.system.settings.language')"
                       :label="$t('message.system.settings.language')" @change="setUILanguage"/>
          <BooleanSetting v-if="is_macos()" :label="$t('message.system.settings.macosAggregateManagement')" :enabled="get_macos_aggregate_management()"
                          @change="set_macos_aggregate_management"
                          :description="$t('message.system.settings.macosAggregateManagementAccessibility')"/>
        </SettingsCard>

        <SettingsCard v-if="isTTSAvailable()" :title="$t('message.system.pages.settings.accessibility')">
          <BooleanSetting :label="$t('message.system.settings.ttsOnButton')"
                          :help="$t('message.system.pages.settings.ttsHelp')"
                          :enabled="isTTSEnabled()" @change="setTTSEnabled"
                          :description="$t('message.system.settings.ttsOnButtonAccessibility')"/>
        </SettingsCard>

        <!-- Recordings named after what's said in them (speech recognition, downloaded when on) -->
        <SettingsCard v-if="speechNaming() !== undefined && speechNaming().supported"
                      :title="$t('message.system.pages.settings.sampler')">
          <BooleanSetting :label="$t('message.system.pages.settings.speechNaming')"
                          :help="$t('message.system.pages.settings.speechNamingHelp')"
                          :enabled="speechNaming().enabled" @change="setSpeechNaming"
                          :description="$t('message.system.pages.settings.speechNaming')"/>
          <ListSetting v-if="speechNaming().enabled" :value="speechLanguage()" :options="getSpeechLanguages()"
                       :help="$t('message.system.pages.settings.speechLanguageHelp')"
                       :description="$t('message.system.pages.settings.speechLanguage')"
                       :label="$t('message.system.pages.settings.speechLanguage')" @change="setSpeechLanguage"/>
          <SettingRow v-if="speechNaming().enabled" :label="$t('message.system.pages.settings.speechEngine')">
            <span class="speech-state" :class="{ error: speechError() !== undefined }" role="status">{{ speechState() }}</span>
            <button v-if="speechError() !== undefined" type="button" class="settings-action"
                    @click="setSpeechNaming(true)">{{ $t('message.system.pages.settings.speechRetry') }}</button>
          </SettingRow>
        </SettingsCard>

        <SettingsCard :title="$t('message.system.pages.settings.updates')">
          <ListSetting :value="getFirmwareSource()" :options="getFirmwareSourceKeys()"
                       :help="$t('message.system.pages.settings.firmwareSourceHelp')"
                       :description="$t('message.system.settings.firmwareSource')"
                       :label="$t('message.system.settings.firmwareSource')" @change="setFirmwareSource"/>
          <ListSetting :value="getLogLevel()" :options="getLogKeys()" restart
                       :help="$t('message.system.pages.settings.logLevelHelp')"
                       :description="$t('message.system.settings.logLevel')"
                       :label="$t('message.system.pages.settings.logLevel')" @change="setLogLevel">
            <button type="button" class="settings-action" @click="openLogs()">{{ $t('message.system.pages.settings.openLogs') }}</button>
          </ListSetting>
        </SettingsCard>

        <!-- The whole configuration in one file, to move to another computer or keep aside -->
        <SettingsCard :title="$t('message.system.backup.title')">
          <SettingRow :label="$t('message.system.backup.download')" :help="$t('message.system.pages.settings.downloadHelp')">
            <span class="settings-inline-toggle">
              <Toggle v-model="backupSamples" :label="$t('message.system.backup.withSamples')"/>
              <span aria-hidden="true" @click="backupSamples = !backupSamples">{{ $t('message.system.backup.withSamples') }}</span>
            </span>
            <a class="settings-action primary" :href="backupUrl()" download>{{ $t('message.system.pages.settings.downloadButton') }}</a>
          </SettingRow>
          <SettingRow :label="$t('message.system.backup.restore')" :help="$t('message.system.pages.settings.restoreHelp')">
            <input ref="restoreInput" type="file" accept=".zip" hidden @change="onRestoreChosen"/>
            <button ref="restoreButton" type="button" class="settings-action" @click="$refs.restoreInput.click()">{{ $t('message.system.pages.settings.restoreButton') }}</button>
          </SettingRow>
          <SettingRow :label="$t('message.system.pages.settings.history')" :help="$t('message.system.pages.settings.historyHelp')">
            <button type="button" class="settings-action" @click="openBackups()">{{ $t('message.system.backup.openFolder') }}</button>
          </SettingRow>
        </SettingsCard>

        <SettingsCard danger :title="$t('message.system.pages.settings.reset')">
          <SettingRow :label="$t('message.system.settings.recoverDefaults')" :help="$t('message.system.pages.settings.recoverHelp')">
            <button type="button" class="settings-action" :ref="'recoverProfiles'" @click="askRecover('Profiles')">{{ $t('message.system.settings.recoverOptions.profiles') }}</button>
            <button type="button" class="settings-action" :ref="'recoverMicProfiles'" @click="askRecover('MicProfiles')">{{ $t('message.system.settings.recoverOptions.micProfiles') }}</button>
            <button type="button" class="settings-action" :ref="'recoverPresets'" @click="askRecover('Presets')">{{ $t('message.system.settings.recoverOptions.presets') }}</button>
            <button type="button" class="settings-action" :ref="'recoverIcons'" @click="askRecover('Icons')">{{ $t('message.system.settings.recoverOptions.icons') }}</button>
          </SettingRow>
          <SettingRow :label="$t('message.system.settings.shutdownUtility')" :help="$t('message.system.pages.settings.shutdownHelp')">
            <button type="button" class="settings-action danger" ref="shutdownButton" @click="shutdown_util()">{{ $t('message.system.settings.shutdownUtility') }}</button>
          </SettingRow>
        </SettingsCard>
      </div>
    </AccessibleModal>
    <!-- Restoring only adds the default files that are missing, it never replaces a file -->
    <AccessibleModal ref="restoreConfirm" id="confirm_restore" :show_close="false">
      <template v-slot:title>{{ $t('message.system.backup.confirmTitle') }}</template>
      <template v-slot:default>{{ $t('message.system.backup.confirmMessage', {name: restoreFile ? restoreFile.name : ''}) }}</template>
      <template v-slot:footer>
        <ModalButton ref="restoreOk" @click="restoreBackup()">{{ $t('message.system.backup.restore') }}</ModalButton>
        <ModalButton @click="$refs.restoreConfirm.closeModal()">{{ $t('message.sampleManager.cancel') }}</ModalButton>
      </template>
    </AccessibleModal>
    <AccessibleModal ref="recoverConfirm" id="confirm_recover" :show_close="false">
      <template v-slot:title>{{ $t('message.system.settings.recoverConfirmTitle') }}</template>
      <template v-slot:default>{{ $t('message.system.settings.recoverConfirmMessage', {type: recoverLabel()}) }}</template>
      <template v-slot:footer>
        <ModalButton ref="recoverOk" @click="recover_defaults()">{{ $t('message.system.settings.recoverConfirmOk') }}</ModalButton>
        <ModalButton @click="$refs.recoverConfirm.closeModal()">{{ $t('message.sampleManager.cancel') }}</ModalButton>
      </template>
    </AccessibleModal>
    <AccessibleModal ref="shutdownConfirm" id="confirm_shutdown" @modal-close="closeConfirm">
      <template v-slot:title>{{ $t('message.system.settings.shutdownConfirmTitle') }}</template>
      <template v-slot:default>{{ $t('message.system.settings.shutdownConfirmMessage') }}</template>
      <template v-slot:footer>
        <ModalButton @click="isShutdown = true; $refs.shutdownConfirm.closeModal()">{{ $t('message.modalButtons.yes') }}</ModalButton>
        <ModalButton ref="focusNo" @click="$refs.shutdownConfirm.closeModal()">{{ $t('message.modalButtons.no') }}</ModalButton>
      </template>
    </AccessibleModal>
  </div>
</template>

<script>
import AccessibleModal from "@/components/design/modal/AccessibleModal.vue";
import BigButton from "@/components/buttons/BigButton.vue";
import {store} from "@/store";
import {errorMessage, getBaseHTTPAddress, websocket} from "@/util/sockets";
import {languages} from "@/lang/config";
import Toggle from "@/components/design/Toggle.vue";
import SettingsCard from "@/components/sections/system/settings/SettingsCard.vue";
import SettingRow from "@/components/sections/system/settings/SettingRow.vue";
import BooleanSetting from "@/components/sections/system/modals/settings/BooleanSetting.vue";
import ListSetting from "@/components/sections/system/modals/settings/ListSetting.vue";
import ModalButton from "@/components/design/modal/ModalButton.vue";

export default {
  props: {
    // Shows the content in place (System section) instead of a button opening a dialog
    inline: {type: Boolean, default: false},
  },
  name: "SettingsButton",
  computed: {
    languages() {
      return languages
    },
    store() {
      return store
    }
  },
  components: {Toggle, SettingsCard, SettingRow, ModalButton, ListSetting, BooleanSetting, BigButton, AccessibleModal},

  data() {
    return {
      // The defaults waiting for confirmation (Profiles, MicProfiles, Icons or Presets)
      pendingRecover: undefined,
      // Backup: whether the download includes the samples, and the archive to restore
      backupSamples: false,
      restoreFile: undefined,
      isShutdown: false,
    }
  },

  methods: {
    isLanguageSupported() {
      if (store.getConfig() === null) {
        return false;
      }
      return store.getConfig().hasOwnProperty("locale");
    },

    getLanguageKeys() {
      let options = [
        {
          key: "-1",
          value: this.$t('message.system.settings.useSystem')
        },
      ];

      for (let locale of Object.keys(languages)) {
        options.push({
          key: locale,
          value: languages[locale]
        })
      }
      return options;
    },

    getLogKeys() {
      return [
        {
          key: "Off",
          value: this.$t('message.system.settings.logLevels.off'),
        },
        {
          key: "Error",
          value: this.$t('message.system.settings.logLevels.error'),
        },
        {
          key: "Warn",
          value: this.$t('message.system.settings.logLevels.warn'),
        },
        {
          key: "Info",
          value: this.$t('message.system.settings.logLevels.info'),
        },
        {
          key: "Debug",
          value: this.$t('message.system.settings.logLevels.debug'),
        },
        {
          key: "Trace",
          value: this.$t('message.system.settings.logLevels.trace'),
        },
      ];
    },

    getFirmwareSourceKeys() {
      return [
        {
          key: "Live",
          value: this.$t('message.system.settings.firmwareSources.live'),
        },
        {
          key: "Beta",
          value: this.$t('message.system.settings.firmwareSources.beta'),
        }
      ]
    },

    getUIHandlerKeys() {
      let options = [];
      options.push({
        key: "browser",
        value: this.$t('message.system.settings.uiHandlers.browser')
      });
      if (this.getAppPath() !== null) {
        options.push({
          key: "app",
          value: this.$t('message.system.settings.uiHandlers.app')
        });
      }
      if (this.isCustomPath()) {
        options.push({
          key: "custom",
          value: this.$t('message.system.settings.uiHandlers.custom')
        });
      }

      return options;
    },

    getUIHandler() {
      if (this.getActivePath() === null) {
        return "browser";
      }
      if (this.isActivePath()) {
        return "app";
      }
      return "custom";
    },

    setUIHandler(value) {
      let newValue = null;
      if (value === "app") {
        newValue = this.getAppPath();
      }
      if (value === "custom") {
        // Do nothing here..
        return;
      }
      websocket.send_daemon_command({"SetActivatorPath": newValue})
    },

    setUILanguage(value) {
      let language = value;
      if (language === "-1") {
        language = null;
      }
      websocket.send_daemon_command({"SetLocale": language}).then(() => {
        if (language === null) {
          language = store.getConfig().locale.system_locale;
        }

        this.$i18n.locale = language;
      });
    },

    getUILanguageIsSystem() {
      if (store.getConfig() === null) {
        return true;
      }

      // If the User Locale is null, defer to the system locale..
      return store.getConfig().locale.user_locale === null;
    },

    getCurrentLanguage() {
      if (store.getConfig() === null) {
        return "-1";
      }

      if (store.getConfig().locale.user_locale === null) {
        return "-1";
      }
      return store.getConfig().locale.user_locale;
    },

    isCurrentLanguage(lang) {
      if (lang === "-1") {
        return this.getUILanguageIsSystem();
      }
      return lang === store.getConfig().locale.user_locale;
    },

    getActivePath() {
      if (store.getConfig() === undefined) {
        return null;
      }
      return store.getConfig().activation.active_path;
    },
    getAppPath() {
      if (store.getConfig() === undefined) {
        return "";
      }
      return store.getConfig().activation.app_path;
    },
    isCustomPath() {
      if (store.getConfig() === undefined) {
        return false;
      }
      let active_path = store.getConfig().activation.active_path;
      return (active_path !== null && !this.isActivePath());
    },
    isActivePath() {
      if (store.getConfig() === undefined || this.getActivePath() === null) {
        return false;
      }
      // Thanks to Windows Case-Insensitive paths :D
      return this.getActivePath().localeCompare(this.getAppPath(), undefined, {sensitivity: 'base'}) === 0;
    },

    getLogLevel() {
      if (store.getConfig() === undefined) {
        return "Debug";
      }
      return store.getConfig().log_level;
    },
    setLogLevel(value) {
      websocket.send_daemon_command({"SetLogLevel": value});
    },

    getFirmwareSource() {
      if (store.getConfig() === undefined) {
        return "Live";
      }
      return store.getConfig().firmware_source;
    },
    setFirmwareSource(value) {
      websocket.send_daemon_command({"SetFirmwareSource": value});
    },

    openLogs() {
      websocket.open_path("Logs");
    },

    get_macos_aggregate_management() {
      if (store.getConfig() === undefined) {
        return true;
      }
      return !store.getConfig().handle_macos_aggregates;
    },

    set_macos_aggregate_management(value) {
      websocket.send_daemon_command({"HandleMacOSAggregates": !value});
    },

    isAutostart() {
      if (store.getConfig() === undefined) {
        return false;
      }

      return store.getConfig().autostart_enabled;
    },

    setAutoStart(value) {
      websocket.send_daemon_command({"SetAutoStartEnabled": value});
    },

    isShowUi() {
      if (store.getConfig() === undefined) {
        return false;
      }

      return store.getConfig().open_ui_on_launch;
    },

    setShowUi(value) {
      websocket.send_daemon_command({"SetUiLaunchOnLoad": value});
    },

    isShowIcon() {
      if (store.getConfig() === undefined) {
        return true;
      }

      return store.getConfig().show_tray_icon;
    },

    setShowIcon(value) {
      websocket.send_daemon_command({"SetShowTrayIcon": value});
    },

    speechNaming() {
      const config = store.getConfig();
      return (config === undefined || config === null) ? undefined : config.speech_naming;
    },

    setSpeechNaming(value) {
      websocket.send_daemon_command({"SetSpeechNaming": value});
    },

    speechLanguage() {
      return this.speechNaming().language || "auto";
    },

    setSpeechLanguage(value) {
      websocket.send_daemon_command({"SetSpeechNamingLanguage": value === "auto" ? null : value});
    },

    // Languages Whisper knows well, named in the interface's language
    getSpeechLanguages() {
      const codes = ["fr", "en", "de", "es", "it", "pt", "nl", "pl", "ru", "uk", "tr", "sv", "ja", "ko", "zh", "ar"];
      let names;
      try {
        names = new Intl.DisplayNames([this.$i18n.locale.replace("_", "-"), "en"], {type: "language"});
      } catch {
        names = undefined;
      }
      const options = codes.map((code) => ({key: code, value: names ? names.of(code) : code}))
          .sort((a, b) => a.value.localeCompare(b.value));
      return [{key: "auto", value: this.$t('message.system.pages.settings.speechAuto')}, ...options];
    },

    speechError() {
      const engine = this.speechNaming().engine;
      return (engine !== null && typeof engine === "object" && engine.Failed !== undefined) ? engine.Failed : undefined;
    },

    speechState() {
      const engine = this.speechNaming().engine;
      if (engine === "Ready") return this.$t('message.system.pages.settings.speechReady');
      if (engine === "NotInstalled") return this.$t('message.system.pages.settings.speechNotInstalled');
      if (engine !== null && typeof engine === "object" && engine.Downloading !== undefined) {
        return this.$t('message.system.pages.settings.speechDownloading', {progress: engine.Downloading});
      }
      if (this.speechError() !== undefined) {
        return this.$t('message.system.pages.settings.speechFailed', {error: this.speechError()});
      }
      return "";
    },

    isTTSAvailable() {
      if (store.getConfig() === undefined) {
        return false;
      }

      return store.getConfig().tts_enabled !== null;
    },

    isTTSEnabled() {
      return store.getConfig().tts_enabled;
    },

    setTTSEnabled(value) {
      websocket.send_daemon_command({"SetTTSEnabled": value});
    },

    openBackups() {
      websocket.open_path("Backups");
    },
    backupUrl() {
      return `${getBaseHTTPAddress()}files/backup${this.backupSamples ? "?samples=1" : ""}`;
    },

    onRestoreChosen(event) {
      this.restoreFile = event.target.files[0];
      event.target.value = "";
      if (this.restoreFile) this.$refs.restoreConfirm.openModal(this.$refs.restoreOk, this.$refs.restoreButton);
    },

    restoreBackup() {
      this.$refs.restoreConfirm.closeModal();
      const form = new FormData();
      form.append("file", this.restoreFile, this.restoreFile.name);
      fetch(`${getBaseHTTPAddress()}files/backup-restore`, {method: "POST", body: form})
          .then(response => response.json())
          .then(result => {
            if (result.Error !== undefined) {
              store.addToast("error", result.Error);
            } else {
              store.addToast("ok", this.$t('message.system.backup.restored', result));
            }
          })
          .catch(error => store.addToast("error", String(error)));
    },

    recoverLabel() {
      const keys = {Profiles: "profiles", MicProfiles: "micProfiles", Icons: "icons", Presets: "presets"};
      return this.pendingRecover ? this.$t(`message.system.settings.recoverOptions.${keys[this.pendingRecover]}`) : "";
    },

    askRecover(type) {
      this.pendingRecover = type;
      this.$refs.recoverConfirm.openModal(this.$refs.recoverOk, this.$refs[`recover${type}`]);
    },

    recover_defaults() {
      const label = this.recoverLabel();
      this.$refs.recoverConfirm.closeModal();
      websocket.send_daemon_command({"RecoverDefaults": this.pendingRecover})
          .then(() => store.addToast("ok", this.$t('message.system.settings.recoverDone', {type: label})))
          .catch(error => store.addToast("error", errorMessage(error)));
    },

    closeConfirm() {
      if (this.isShutdown) {
        this.isShutdown = false;
        websocket.send_daemon_command("StopDaemon");
      } else if (this.inline) {
        // Shown in place: there's no dialog to reopen, go back to the button
        this.$nextTick(() => this.$refs.shutdownButton.focus());
      } else {
        this.$refs.modal.openModal(this.$refs.shutdownButton);
      }
    },

    shutdown_util() {
      this.$refs.modal.closeModal();
      this.$nextTick(() => {
        this.$refs.shutdownConfirm.openModal(this.$refs.focusNo);
      });
    },

    // It annoys me that this has to exist... but it is what it is :D
    is_macos() {
      if (store.getConfig() === undefined) {
        return true;
      }


      // Based on https://doc.rust-lang.org/std/env/consts/constant.OS.html - It's not my fault if it doesn't work!
      return store.getConfig().platform === "macos";
    }
  },
};
</script>

<style scoped>
.speech-state {
  font-size: 13px;
  color: var(--c-muted);
}

.speech-state.error {
  color: var(--c-danger);
}
</style>
