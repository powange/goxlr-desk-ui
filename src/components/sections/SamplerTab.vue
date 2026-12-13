<template>
  <GroupContainer class="pads-card" :title="$t('message.sampler.pads.title')">
    <div class="pad-panel">
      <div class="pad-row">
        <span class="field-label">{{ $t('message.sampler.banks.bankTitle') }}</span>
        <SegmentedControl :options="getBankOptions()" :selected="activeBank" @selection-changed="setActiveBank"
                          :label="$t('message.sampler.banks.bankTitle')"/>
      </div>

      <div class="pads" role="group" :aria-label="$t('message.sampler.banks.buttonLabel', {activeBank: activeBank})">
        <div v-for="option in getButtonOptions()" :key="option.id" class="pad-wrap">
        <button type="button" class="pad"
                :aria-pressed="option.id === activeButton"
                :class="{ selected: option.id === activeButton, filled: getPadSamples(option.id).length > 0, drop: dropButton === option.id, playing: isPlaying(option.id) }"
                @click="setActiveButton(option.id)"
                @dragover="onPadDragOver($event, option.id)" @dragleave="onPadDragLeave(option.id)"
                @drop="onPadDrop($event, option.id)">
          <span class="pad-key">{{ option.label }}</span>
          <span class="pad-name">{{ getPadSamples(option.id).length > 0 ? getPadSamples(option.id)[0].name : $t('message.sampler.pads.empty') }}</span>
          <span class="pad-meta" v-if="getPadSamples(option.id).length > 0">
            {{ $t('message.sampler.pads.count', {count: getPadSamples(option.id).length}) }} · {{ getFunctionLabel(option.id) }}
          </span>
          <span class="pad-tip" v-if="dropButton === option.id">{{ $t('message.sampler.pads.dropHere') }}</span>
        </button>
        <!-- Plays the pad like the device's button does (its function and play order) -->
        <button v-if="getPadSamples(option.id).length > 0" type="button" class="pad-play"
                :aria-label="isPlaying(option.id) ? $t('message.sampler.pads.stop', {button: option.label}) : $t('message.sampler.pads.play', {button: option.label})"
                :title="isPlaying(option.id) ? $t('message.sampler.pads.stop', {button: option.label}) : $t('message.sampler.pads.play', {button: option.label})"
                @click="togglePlay(option.id)">
          <font-awesome-icon :icon="isPlaying(option.id) ? 'fa-solid fa-stop' : 'fa-solid fa-play'"/>
        </button>
        <!-- An empty pad records, as holding it on the device does (with the pre-record buffer) -->
        <button v-else type="button" class="pad-play record" :class="{ recording: isRecording(option.id) }"
                :aria-label="isRecording(option.id) ? $t('message.sampler.pads.stopRecording', {button: option.label}) : $t('message.sampler.pads.record', {button: option.label})"
                :title="isRecording(option.id) ? $t('message.sampler.pads.stopRecording', {button: option.label}) : $t('message.sampler.pads.record', {button: option.label})"
                @click="toggleRecord(option.id)">
          <font-awesome-icon :icon="isRecording(option.id) ? 'fa-solid fa-stop' : 'fa-solid fa-circle'"/>
        </button>
        </div>
      </div>

      <div class="pad-row">
        <span class="field-label">{{ $t('message.sampler.banks.functionTitle') }}</span>
        <SelectMenu class="pad-select" :options="getFunctionOptions()" :selected="getActiveFunction()"
                    @select="setActiveFunction"
                    :label="$t('message.sampler.banks.functionLabel', {activeButton: activeButton, activeBank: activeBank})"/>
      </div>

      <div class="pad-row">
        <span class="field-label">{{ $t('message.sampler.banks.playOrderTitle') }}</span>
        <SegmentedControl :options="getOrderOptions()" :selected="getActiveOrder()" @selection-changed="setActiveOrder"
                          :label="$t('message.sampler.banks.playOrderLabel', {activeButton: activeButton, activeBank: activeBank})"/>
      </div>

      <div class="pad-row">
        <span class="field-label">{{ $t('message.sampler.lighting.label') }}</span>
        <AppButton ref="lightingButton" @click="openLighting">
          <font-awesome-icon icon="fa-solid fa-lightbulb"/>
          <span>{{ $t('message.common.lighting') }}</span>
        </AppButton>
      </div>
    </div>
  </GroupContainer>
  <GroupContainer class="button-samples" :title="$t('message.sampler.samplesTitle')">
    <!-- Widens with the card: the names (and, with room, their length and format) are shown in full -->
    <WidgetContainer class="sample-list" max-width="none">
      <template #title>{{ $t('message.sampler.samples.samplesTitle') }}</template>
      <ScrollingRadioList
          group="sampler_samples"
          :options="getSampleOptions()"
          :selected="activeSample"
          @selection-changed="setActiveSample"
          :label="$t('message.sampler.samples.samplesLabel', { activeButton: activeButton, activeBank: activeBank })"
      >
        <template #item-actions="{ option }">
          <!-- The same editor and renaming as the samples library -->
          <button type="button" class="item-action" :disabled="getSamplePath(option.label) === undefined"
                  :title="$t('message.sampleManager.edit')"
                  :aria-label="$t('message.sampler.samples.editSampleLabel', { name: option.label })"
                  @click.prevent.stop="editSample(option.label, $event)">
            <font-awesome-icon icon="fa-solid fa-scissors"/>
          </button>
          <button type="button" class="item-action" :disabled="getSamplePath(option.label) === undefined"
                  :title="$t('message.sampleManager.rename')"
                  :aria-label="$t('message.sampler.samples.renameSampleLabel', { name: option.label })"
                  @click.prevent.stop="renameSample(option.label, $event)">
            <font-awesome-icon icon="fa-solid fa-pen"/>
          </button>
        </template>
        <ButtonItem
            id="add_sample"
            ref="add_sample_button"
            :label="$t('message.sampler.samples.addSampleLabel')"
            :text="$t('message.sampler.samples.addSample')"
            :centered="true"
            @click="this.$refs.add_sample_modal.openModal($refs.sample_selector, $refs.add_sample_button);"
        >+
        </ButtonItem>
      </ScrollingRadioList>
    </WidgetContainer>
    <Slider :title="$t('message.sampler.samples.gain')" :id=0 :slider-min-value=0 :slider-max-value=200
            :text-suffix="$t('message.suffixes.percentage')" :slider-value=getSampleVolume() @value-changed="setVolume"
            :store-path="getStorePath()" :disabled="isVolumeDisabled()" @blur="commitValue"
    />


    <AudioVisualiser
        class="visualiser"
        :active-bank="activeBank"
        :active-button="activeButton"
        :active-sample="parseInt(activeSample)"
        @deselect-sample="activeSample = '-1'"
        :sample-name="getActiveSampleName(activeSample)"
    />
  </GroupContainer>

  <AccessibleModal ref="lightingModal" id="samplerLighting" width="min(560px, 94vw)" body-padding="0"
                   @modal-close="lightingOpen = false">
    <template v-slot:title>{{ $t('message.sampler.lighting.title') }}</template>
    <SamplerLighting v-if="lightingOpen" :bank="activeBank"/>
  </AccessibleModal>

  <AccessibleModal
      ref="add_sample_modal"
      id="add_sample"
      :show_footer="true"
      @modal-close="stopAudio()"
  >
    <template v-slot:title>
      <span>{{ $t('message.sampler.samples.addSampleLabel') }}</span>
      <button
          class="openButton"
          @click="openSamples"
          :aria-label="$t('message.sampler.samples.accessibilityOpenSamplesDirectory')"
      >
        <font-awesome-icon icon="fa-solid fa-folder"/>
      </button>
    </template>

    <SampleFileSelector ref="sample_selector" max-height="300px" group="add_sample_list" prefix="add_sample_"/>

    <template v-slot:footer>
      <div style="display: flex; flex-direction: row">
        <div style="width: 50%; text-align: left; padding-left: 10px;">
          <ModalButton
              style="width: 50px; padding: 8px 2px"
              ref="err"
              class="modal-default-button"
              :enabled="hasSelectedSample()"
              @click="toggleAudio"
          >
            <font-awesome-icon :icon="getPlaybackButton()"></font-awesome-icon>
          </ModalButton>
        </div>
        <div style="text-align: right; width: 50%">
          <ModalButton
              ref="ok"
              class="modal-default-button"
              :enabled="hasSelectedSample()"
              @click="addSample"
          >{{$t('message.sampler.samples.sampleSelector.addButton')}}
          </ModalButton>
        </div>
      </div>
    </template>
  </AccessibleModal>

  <AccessibleModal
      ref="add_sample_wait"
      id="add_sample_wait"
      :show_footer="false"
      :show_close="false"
      :prevent_esc="true"
  >
    <template v-slot:title>{{$t('message.sampler.samples.addSampleWaitTitle')}}</template>
    <div tabindex="0">
      {{$t('message.sampler.samples.addSampleAnalysing')}}<br/>
      {{$t('message.sampler.samples.addSampleProgress', {progress: sampleProgress})}}
    </div>
  </AccessibleModal>

  <AccessibleModal
      ref="add_sample_error"
      id="add_sample_error"
      :show_footer="true"
      :show_close="true"
      :prevent_esc="false"
      @modal-close="clearErrors()"
  >
    <template v-slot:title>{{$t('message.sampler.samples.errorTitle')}}</template>
    <div tabindex="0">
      {{$t('message.sampler.samples.errorText')}}<br/><br/>
      {{ error }}
    </div>
  </AccessibleModal>
</template>

<script>
import AppButton from "@/components/design/AppButton.vue";
import {store} from "@/store";
import SelectMenu from "@/components/design/SelectMenu.vue";
import AudioVisualiser from "@/components/sections/sampler/AudioVisualiser.vue";
import ScrollingRadioList from "@/components/lists/ScrollingRadioList.vue";
import WidgetContainer from "@/components/containers/WidgetContainer.vue";
import GroupContainer from "@/components/containers/GroupContainer.vue";
import ButtonItem from "@/components/lists/ButtonItem.vue";
import AccessibleModal from "@/components/design/modal/AccessibleModal.vue";
import ModalButton from "@/components/design/modal/ModalButton.vue";
import {websocket} from "@/util/sockets";
import SampleFileSelector from "@/components/sections/sampler/SampleFileSelector.vue";
import Slider from "@/components/slider/Slider.vue";
import SegmentedControl from "@/components/design/SegmentedControl.vue";
import SamplerLighting from "@/components/sections/sampler/SamplerLighting.vue";
import {getDraggedSamples, isSampleDrag} from "@/util/sampleDrag";

export default {
  // edit-sample / rename-sample: (path in the samples folder, file name, element to give the focus back to)
  emits: ["on-sample-bank-change", "sample-drop", "edit-sample", "rename-sample"],

  name: "SamplerTab",
  components: {AppButton, SelectMenu, 
    Slider,
    SegmentedControl,
    SamplerLighting,
    SampleFileSelector,

    ModalButton,
    AccessibleModal,
    ButtonItem,
    GroupContainer,
    ScrollingRadioList,
    WidgetContainer,
    AudioVisualiser,
  },

  data() {
    return {
      last_error: undefined,

      // The bank shown follows the one active on the device
      activeBank: store.getActiveDevice().sampler.active_bank,
      // The sample being added from the Add dialog, for the announcement once it's done
      addedName: undefined,
      activeButton: "TopLeft",
      activeSample: "-1",
      // The pad samples are being dragged over
      dropButton: undefined,
      lightingOpen: false,

      showAddModal: false,
      waitModal: false,
    };
  },

  methods: {
    isActive(key) {
      return store.getActiveDevice().sampler.active_bank === key;
    },

    getBankOptions() {
      return [
        {id: "A", label: this.$t('message.sampler.banks.bank.a')},
        {id: "B", label: this.$t('message.sampler.banks.bank.b')},
        {id: "C", label: this.$t('message.sampler.banks.bank.c')},
      ];
    },

    // The bank's lighting (moved here from the Lighting section)
    openLighting() {
      this.lightingOpen = false;
      this.$nextTick(() => {
        this.lightingOpen = true;
        this.$refs.lightingModal.openModal(undefined, this.$refs.lightingButton);
      });
    },

    getPadSamples(button) {
      return store.getActiveDevice().sampler.banks[this.activeBank][button].samples;
    },

    getFunctionLabel(button) {
      const id = store.getActiveDevice().sampler.banks[this.activeBank][button].function;
      const option = this.getFunctionOptions().find(option => option.id === id);
      return option ? option.label : id;
    },

    // Samples dragged from the library onto a pad are assigned through the same dialog as the
    // visualiser's buttons.
    onPadDragOver(event, button) {
      if (!isSampleDrag(event)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
      this.dropButton = button;
    },

    onPadDragLeave(button) {
      if (this.dropButton === button) this.dropButton = undefined;
    },

    onPadDrop(event, button) {
      if (!isSampleDrag(event)) return;
      event.preventDefault();
      this.dropButton = undefined;
      const paths = getDraggedSamples(event);
      if (paths.length > 0) {
        this.setActiveButton(button);
        this.$emit("sample-drop", {button, paths, bank: this.activeBank});
      }
    },

    getButtonOptions() {
      return [
        {id: "TopLeft", label: this.$t('message.sampler.banks.buttons.topLeft')},
        {id: "TopRight", label: this.$t('message.sampler.banks.buttons.topRight')},
        {id: "BottomLeft", label: this.$t('message.sampler.banks.buttons.bottomLeft')},
        {id: "BottomRight", label: this.$t('message.sampler.banks.buttons.bottomRight')},
      ];
    },

    getFunctionOptions() {
      return [
        {id: "PlayNext", label: this.$t('message.sampler.banks.functions.playNext')},
        {id: "PlayStop", label: this.$t('message.sampler.banks.functions.playStop')},
        {id: "PlayFade", label: this.$t('message.sampler.banks.functions.playFade')},
        {id: "StopOnRelease", label: this.$t('message.sampler.banks.functions.stopOnRelease')},
        {id: "FadeOnRelease", label: this.$t('message.sampler.banks.functions.fadeOnRelease')},
        {id: "Loop", label: this.$t('message.sampler.banks.functions.loop')},
      ];
    },

    getOrderOptions() {
      return [
        {id: "Sequential", label: this.$t('message.sampler.banks.playOrders.sequential')},
        {id: "Random", label: this.$t('message.sampler.banks.playOrders.random')},
      ];
    },

    openSamples() {
      websocket.open_path("Samples");
    },

    getSampleOptions() {
      let samples = [];
      this.getSamples().forEach((sample, index) => {
        let path = this.getSamplePath(sample.name);
        samples.push({
          id: index.toString(),
          label: sample.name,
          icon: path === undefined ? "fa-solid fa-triangle-exclamation" : "fa-solid fa-music",
          detail: path === undefined ? undefined : this.describeSample(sample.name),
          badgeLabel: path === undefined ? this.$t('message.sampler.samples.sampleMissing') : undefined,
        });
      });
      return samples;
    },

    // The sampler only knows file names: the file's path in the samples folder (its sub folder)
    getSamplePath(name) {
      let files = store.getSampleFiles();
      if (files === undefined || files === null) {
        return undefined;
      }
      for (let key of Object.keys(files)) {
        let path = key.replace(/\\/g, '/');
        if (path.split('/').pop() === name) {
          return path;
        }
      }
      return undefined;
    },

    // "0:03.2 · WAV", as in the samples library
    describeSample(name) {
      let parts = [];
      let path = this.getSamplePath(name);
      let info = path === undefined ? undefined : this.getSampleInfo(path);
      if (info !== undefined && info.duration !== undefined && info.duration !== null) {
        let minutes = Math.floor(info.duration / 60);
        let seconds = (info.duration - minutes * 60).toFixed(1).padStart(4, '0');
        parts.push(`${minutes}:${seconds}`);
      }
      let dot = name.lastIndexOf('.');
      if (dot > 0) {
        parts.push(name.substring(dot + 1).toUpperCase());
      }
      if (path !== undefined && path.includes('/')) {
        parts.unshift(path.split('/').slice(0, -1).join('/'));
      }
      return parts.length > 0 ? parts.join(' · ') : undefined;
    },

    getSampleInfo(path) {
      let files = store.getSampleFiles();
      for (let key of Object.keys(files)) {
        if (key.replace(/\\/g, '/') === path) {
          return files[key];
        }
      }
      return undefined;
    },

    editSample(name, event) {
      let path = this.getSamplePath(name);
      if (path !== undefined) {
        this.$emit("edit-sample", path, name, event.currentTarget);
      }
    },

    renameSample(name, event) {
      let path = this.getSamplePath(name);
      if (path !== undefined) {
        this.$emit("rename-sample", path, name, event.currentTarget);
      }
    },

    isPlaying(button) {
      return store.getActiveDevice().sampler.banks[this.activeBank][button].is_playing;
    },

    isRecording(button) {
      return store.getActiveDevice().sampler.banks[this.activeBank][button].is_recording;
    },

    toggleRecord(button) {
      const command = this.isRecording(button)
          ? {StopSampleRecording: [this.activeBank, button]}
          : {StartSampleRecording: [this.activeBank, button]};
      websocket.send_command(store.getActiveSerial(), command);
    },

    togglePlay(button) {
      const command = this.isPlaying(button)
          ? {StopSamplePlayback: [this.activeBank, button]}
          : {PlayNextSample: [this.activeBank, button]};
      websocket.send_command(store.getActiveSerial(), command);
    },

    setActiveBank(bank) {
      this.activeBank = bank;
      this.activeSample = "-1";
      if (!this.isActive(bank)) {
        websocket.send_command(store.getActiveSerial(), {"SetActiveSamplerBank": bank});
      }
      this.$emit("on-sample-bank-change", bank);
    },

    setActiveButton(button) {
      this.activeButton = button;
      this.activeSample = "-1";
    },

    getActiveFunction() {
      return store.getActiveDevice().sampler.banks[this.activeBank][
          this.activeButton
          ].function;
    },
    setActiveFunction(sampleFunction) {
      websocket.send_command(store.getActiveSerial(), {
        SetSamplerFunction: [
          this.activeBank,
          this.activeButton,
          sampleFunction,
        ],
      });
    },
    getActiveOrder() {
      return store.getActiveDevice().sampler.banks[this.activeBank][
          this.activeButton
          ].order;
    },
    setActiveOrder(sampleOrder) {
      websocket.send_command(store.getActiveSerial(), {
        SetSamplerOrder: [this.activeBank, this.activeButton, sampleOrder],
      });
    },

    getSamples() {
      return store.getActiveDevice().sampler.banks[this.activeBank][
          this.activeButton
          ].samples;
    },

    hasSelectedSample() {
      // This may not have been mounted when this is first called, so fail-safe.
      if (this.$refs.sample_selector === undefined) {
        return false;
      }

      return this.$refs.sample_selector.getSelectedSampleName() !== undefined;
    },

    setActiveSample(id) {
      this.activeSample = id;
    },

    addSample() {
      let name = this.$refs.sample_selector.getSelectedSampleName();
      this.addedName = name;

      // If we're adding a sample, we need to drop the return focus...
      this.$refs.add_sample_modal.returnFocus = undefined;
      this.$refs.add_sample_modal.closeModal();

      websocket.send_command(store.getActiveSerial(), {
        AddSample: [this.activeBank, this.activeButton, name],
      }).catch(error => {
        this.last_error = error.Error;
      });

    },
    getActiveSampleName: function (id) {
      if (id === "-1") {
        return "";
      }

      // If a sample button is cleared, the active sample disappears, we need to return nothing..
      if (store.getActiveDevice().sampler.banks[this.activeBank][this.activeButton].samples[id] === undefined) {
        return "";
      }

      return store.getActiveDevice().sampler.banks[this.activeBank][
          this.activeButton
          ].samples[id].name;
    },

    stopAudio() {
      this.$refs.sample_selector.stopPlayback();
    },

    toggleAudio() {
      this.$refs.sample_selector.toggleAudio();
    },

    getPlaybackButton() {
      // Again, fail safe..
      if (this.$refs.sample_selector === undefined) {
        return "play";
      }

      if (this.$refs.sample_selector.isAudioPlaying()) {
        return "stop";
      }
      return "play";
    },

    clearErrors() {
      if (this.last_error !== undefined) {
        this.last_error = undefined;
      }

      if (store.getActiveDevice().sampler.processing_state.last_error !== null) {
        websocket.send_command(store.getActiveSerial(), {
          ClearSampleProcessError: []
        });
      }
    },

    getSampleVolume() {
      if (this.activeSample !== "-1") {
        let sample_name = this.getActiveSampleName(this.activeSample);

        // eslint-disable-next-line no-unused-vars
        for (let [key, sample] of Object.entries(store.getSampleFiles())) {
          if (sample.name === sample_name) {
            return sample.gain_pct;
          }
        }
      }
      // Not found, or not selected, either way, hit the default.
      return 100;
    },

    setVolume(id, volume) {
      // Get the Selected Sample Name..
      let sample_name = this.getActiveSampleName(this.activeSample);

      websocket.send_daemon_command({
        "SetSampleGainPct": [sample_name, volume]
      })
    },
    getStorePath() {
      return "";
    },
    commitValue() {
      websocket.send_daemon_command("ApplySampleChange");
    },

    isVolumeDisabled() {
      if (this.activeSample === '-1') {
        return true;
      }

      if (store.getActiveDevice().sampler.banks[this.activeBank][
          this.activeButton
          ].is_playing) {
        return true;
      }
      return false;

    },
  },

  computed: {
    hasError() {
      if (this.last_error !== undefined) {
        return true;
      }
      return store.getActiveDevice().sampler.processing_state.last_error !== null;
    },

    error() {
      if (this.last_error !== undefined) {
        return this.last_error;
      }
      if (store.getActiveDevice().sampler.processing_state.last_error !== null) {
        return store.getActiveDevice().sampler.processing_state.last_error;
      }

      return this.$t('message.sampler.samples.genericError');
    },

    sampleProgress() {
      return store.getActiveDevice().sampler.processing_state.progress;
    },

    deviceBank() {
      return store.getActiveDevice().sampler.active_bank;
    },
  },

  watch: {
    deviceBank(bank) {
      if (bank !== this.activeBank) {
        this.activeBank = bank;
        this.activeSample = "-1";
      }
    },

    sampleProgress(newValue, oldValue) {
      // The assign dialog shows its own progress
      if (store.sampleAssignBusy) return;

      // If we're going from null to not null, open the dialog..
      if ((oldValue === null) && (newValue !== null)) {
        // We need to open the Progress Dialog..
        this.$refs.add_sample_wait.openModal(undefined, this.$refs.add_sample_button);
        store.setAccessibilityNotification(
            "polite",
            this.$t('message.sampler.samples.accessibilityAnalysing')
        );
      }

      if (oldValue !== null && newValue !== null && this.$refs.add_sample_wait !== undefined && !this.$refs.add_sample_wait.isOpen()) {
        // User has opened the page while something was processing? Throw open the modal.
        this.$refs.add_sample_wait.openModal(undefined, this.$refs.add_sample_button);
        store.setAccessibilityNotification(
            "polite",
            this.$t('message.sampler.samples.accessibilityAnalysing')
        );
      }

      // If we're going from a Value to null, close the dialog..
      if ((oldValue !== null && newValue == null) && this.$refs.add_sample_wait.isOpen()) {
        this.$refs.add_sample_wait.closeModal();

        store.setAccessibilityNotification(
            "polite",
            this.$t('message.sampler.samples.accessibilityAdded', {
              name: this.addedName || "",
              activeButton: this.activeButton,
              activeBank: this.activeBank
            })
        );
      }
    },

    hasError: {
      handler(newValue) {
        // The assign dialog shows and clears its own errors
        if (store.sampleAssignBusy) return;
        if (this.$refs.add_sample_error === undefined && newValue === true) {
          // We've picked up a cached error of some description, clear it.
          websocket.send_command(store.getActiveSerial(), {
            ClearSampleProcessError: []
          });

          return;
        }
        if (newValue === true) {
          this.$refs.add_sample_error.openModal(undefined, this.$refs.add_sample_button);
        }
      },
      immediate: true
    }
  }
};
</script>

<style scoped>
/* The panel fills its card (a third of the page), within reason */
.pads-card {
  min-width: 0;
}

.pads-card > :deep(.content) {
  width: 100%;
  justify-content: center;
}

.pad-panel {
  display: grid;
  gap: 14px;
  width: 100%;
  max-width: 520px;
  padding: 6px 0 4px;
}

.pad-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.field-label {
  font-family: var(--f-mono);
  font-size: 10px;
  letter-spacing: .08em;
  text-transform: uppercase;
  color: var(--c-muted);
}

.pad-select {
  flex: 1;
  max-width: 220px;
}

.pads {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.pad-panel .pad {
  position: relative;
  display: grid;
  gap: 4px;
  align-content: start;
  min-height: 92px;
  margin: 0;
  padding: 10px 12px;
  border: 1px solid var(--c-line);
  border-radius: 10px;
  background-color: var(--c-raised);
  color: var(--c-text);
  text-align: left;
  cursor: pointer;
}

.pad-panel .pad.filled {
  border-color: color-mix(in srgb, var(--c-accent) 50%, var(--c-line));
}

.pad-panel .pad:hover {
  background-color: var(--c-hover);
}

.pad-wrap {
  position: relative;
  display: grid;
}

/* Room for the play button */
.pad-panel .pad-wrap .pad {
  padding-right: 46px;
}

.pad-panel .pad.playing {
  border-color: var(--c-ok);
}

.pad-play {
  position: absolute;
  right: 8px;
  bottom: 8px;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1px solid var(--c-field-border);
  background-color: var(--c-raised-2);
  color: var(--c-text);
  cursor: pointer;
}

.pad-play.record {
  color: var(--c-danger);
}

.pad-play.recording {
  background-color: var(--c-danger);
  border-color: var(--c-danger);
  color: var(--c-on-danger);
}

.pad-play:hover {
  background-color: var(--c-accent);
  border-color: var(--c-accent);
  color: var(--c-on-accent);
}

.pad-play:focus-visible {
  outline: 2px solid var(--c-accent);
  outline-offset: 2px;
}

.pad-panel .pad.selected {
  box-shadow: 0 0 0 2px var(--c-accent);
}

.pad-panel .pad.drop {
  border: 2px dashed var(--c-accent);
  background-color: color-mix(in srgb, var(--c-accent) 12%, var(--c-raised));
}

.pad-panel .pad:focus-visible {
  outline: 2px solid var(--c-accent);
  outline-offset: 2px;
}

.pad-key {
  font-family: var(--f-mono);
  font-size: 10px;
  letter-spacing: .08em;
  text-transform: uppercase;
  color: var(--c-muted);
}

.pad-name {
  font-weight: 600;
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.pad-meta {
  font-size: 11px;
  color: var(--c-muted);
}

.pad-tip {
  font-size: 11px;
  font-weight: 600;
  color: var(--c-accent);
}

button {
  border: 0;
  background-color: transparent;
  padding: 0;
  margin-left: 5px;
}

/* The card's content takes its whole width: the list grows, the waveform goes below when it's narrow */
.button-samples > :deep(.content) {
  width: 100%;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 10px;
}

/* The waveform takes about twice the list's width */
.sample-list {
  flex: 1 1 260px;
  min-width: 220px;
  container-type: inline-size;
}

.visualiser {
  flex: 2 1 520px;
  min-width: 0;
}

/* The length and format only when the name still has room */
@container (max-width: 380px) {
  .sample-list :deep(.detail) {
    display: none;
  }
}

.sample-list .item-action {
  margin: 0;
  padding: 6px 7px;
  color: inherit;
  cursor: pointer;
}

.sample-list .item-action:disabled {
  opacity: .4;
  cursor: default;
}

.sample-list .item-action:focus-visible {
  outline: 2px solid var(--c-accent);
  outline-offset: -2px;
}

.openButton {
  display: inline-block;
  color: var(--c-muted);
  font-size: 14px;
}

.openButton:hover {
  color: var(--c-text);
  cursor: pointer;
}
</style>
