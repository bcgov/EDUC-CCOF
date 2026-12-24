<template>
  <v-form>
    <p class="text-h5 text-primary mb-2">Documentation Required</p>
    <div>
      <p class="text-body-1 mb-1">
        Upload supporting documents (for example, receipts, quotes, invoices, and/or budget/finance documents)
      </p>
      <p class="text-body-2">
        {{ FILE_REQUIREMENTS_TEXT }}
      </p>
    </div>
    <v-data-table
      :headers="headers"
      :items="rFIDocuments"
      item-value="id"
      class="data-table-style"
      hide-default-header
      hide-default-footer
      hide-border
      :items-per-page="-1"
      no-data-text=""
    >
      <template #top>
        <v-col flex>
          <AppButton
            v-if="!isLocked"
            id="add-new-file"
            :primary="false"
            size="large"
            class="mb-2"
            :disabled="disabled"
            @click="addNew"
          >
            Add File
          </AppButton>
        </v-col>
      </template>
      <template #item.document="{ item }">
        <div v-if="isSaved(item)" class="saved-document-name">
          <span> {{ item.filename ?? item.file?.name }} </span>
        </div>
        <v-file-input
          v-else
          :id="String(item.id)"
          :model-value="item.file"
          color="#003366"
          :rules="fileRules"
          prepend-icon="mdi-file-upload"
          :clearable="false"
          class="mt-4"
          :accept="FILE_TYPES_ACCEPT"
          :disabled="isLocked || disabled"
          placeholder="Select your file (Optional)"
          @update:model-value="selectFile(item, $event)"
        />
      </template>
      <template #item.description="{ item }">
        <div v-if="isSaved(item)">
          <span> {{ item.description }} </span>
        </div>
        <v-text-field
          v-else
          :model-value="item.description"
          placeholder="Enter a description (Optional)"
          clearable
          :rules="[rules.maxLength(255)]"
          maxlength="255"
          class="mt-4"
          :disabled="isLocked || disabled"
          @update:model-value="updateDescription(item, $event)"
        />
      </template>
      <template #item.actions="{ item }">
        <v-icon
          v-if="!isLocked && !item.uploaded"
          size="small"
          class="delete-document"
          :disabled="disabled"
          @click="deleteItem(item)"
        >
          mdi-delete
        </v-icon>
      </template>
    </v-data-table>
  </v-form>
</template>
<script>
import { mapState } from 'pinia';
import { uuid } from 'vue-uuid';

import AppButton from '@/components/guiComponents/AppButton.vue';

import { useApplicationStore } from '@/store/application.js';
import { useNavBarStore } from '@/store/navBar.js';
import { useReportChangesStore } from '@/store/reportChanges.js';

import { isValidFile } from '@/utils/file.js';
import rules from '@/utils/rules.js';
import { FILE_REQUIREMENTS_TEXT, FILE_TYPES_ACCEPT } from '@/utils/constants.js';

export default {
  components: { AppButton },
  props: {
    currentFacility: {
      type: Object,
      required: true,
    },
    rFIType: {
      type: String,
      required: true,
    },
    rFIDocuments: {
      type: Array,
      required: true,
    },
    disabled: {
      type: Boolean,
      default: false,
    },
  },
  emits: ['addRFIRow', 'updateRFIDocument', 'deleteRFIDocument'],
  data() {
    return {
      headers: [
        { text: 'Document', value: 'document', sortable: false, width: '35%', class: 'table-header' },
        { text: 'Description', value: 'description', sortable: false, width: '55%', class: 'table-header' },
        { text: 'Actions', value: 'actions', sortable: false, class: 'table-header' },
      ],
    };
  },
  computed: {
    ...mapState(useApplicationStore, ['applicationStatus']),
    ...mapState(useNavBarStore, ['isChangeRequest']),
    ...mapState(useReportChangesStore, ['changeRequestStatus']),
    isLocked() {
      if (this.currentFacility?.unlockRfi) {
        return false;
      } else if (this.isChangeRequest) {
        if (!this.changeRequestStatus) {
          return false;
        } else if (this.changeRequestStatus !== 'INCOMPLETE') {
          return true;
        }
      } else if (this.applicationStatus === 'SUBMITTED') {
        return true;
      }
      return false;
    },
  },
  created() {
    this.FILE_REQUIREMENTS_TEXT = FILE_REQUIREMENTS_TEXT;
    this.FILE_TYPES_ACCEPT = FILE_TYPES_ACCEPT;
    this.rules = rules;
    // Uploading a document is optional: keep only the file rules that pass when no file is selected.
    this.fileRules = rules.fileRules.filter((rule) => rule(null) === true);
  },
  methods: {
    // Uploaded rows are already in CMS but have no annotationid until the document list is reloaded.
    isSaved(item) {
      return !!item.annotationid || !!item.uploaded;
    },
    selectFile(item, value) {
      const file = Array.isArray(value) ? value[0] : value;
      this.$emit('updateRFIDocument', {
        id: item.id,
        documentType: this.rFIType,
        file: file || null,
        isValidFile: !file || isValidFile(file),
      });
    },
    updateDescription(item, description) {
      this.$emit('updateRFIDocument', {
        id: item.id,
        documentType: this.rFIType,
        description: description ?? '',
      });
    },
    deleteItem(item) {
      this.$emit('deleteRFIDocument', item);
    },
    addNew() {
      this.$emit('addRFIRow', {
        id: uuid.v1(),
        documentType: this.rFIType,
        file: null,
        description: '',
        isValidFile: true,
      });
    },
  },
};
</script>
<style scoped>
.table-header {
  background-color: #f2f2f2;
}
.data-table-style {
  border-collapse: collapse;
  border-bottom: none;
}
:deep(.v-field__input) {
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
