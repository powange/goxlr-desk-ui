<script>
import VerticalScrollingContainer from "@/components/containers/VerticalScrollingContainer.vue";
import RadioList from "@/components/lists/RadioList.vue";

export default {
  name: "ScrollingRadioList",
  components: {RadioList, VerticalScrollingContainer},

  props: {
    maxHeight: { type: String, optional: true, default: "inherit" },
  },

  methods: {
    getScrollTop() {
      if (this.container !== undefined) {
        return this.container.getMainRef().scrollTop;
      }
      return 0;
    },

    getButtonByRef(name) {
      return this.$refs.radioList.getButtonByRef(name);
    }
  },

  data() {
    return {
      container: undefined,
    }
  },

  mounted() {
    this.container = this.$refs.container;
  },

}
</script>

<template>
  <VerticalScrollingContainer ref="container" :max-height="maxHeight" padding="0px 4px">
    <RadioList ref="radioList" v-bind="$attrs" :scroll-top="getScrollTop">
      <!-- The buttons on each item, passed on when given -->
      <template v-if="$slots['item-actions']" #item-actions="scope">
        <slot name="item-actions" v-bind="scope"></slot>
      </template>
      <slot></slot>
    </RadioList>
  </VerticalScrollingContainer>
</template>
