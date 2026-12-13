<template>
  <!-- The System menu's Updates page: GoXLR Desk itself, then the device's firmware -->
  <div class="updates-page">
    <AppUpdateSection/>
    <FirmwareUpdateButton inline/>
  </div>
</template>

<script>
import AppUpdateSection from "@/components/sections/system/pages/AppUpdateSection.vue";
import FirmwareUpdateButton from "@/components/sections/system/modals/FirmwareUpdateButton.vue";

export default {
  name: "UpdatesPage",
  components: {AppUpdateSection, FirmwareUpdateButton},
  props: {
    // Given to every System page
    inline: {type: Boolean, default: true},
  },
};
</script>

<style scoped>
.updates-page {
  display: flex;
  flex-direction: column;
  gap: 32px;
}
</style>
