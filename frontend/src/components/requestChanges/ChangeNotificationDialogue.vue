<template>
  <v-container fluid>
    <v-form ref="form">
      <div class="text-center">
        <div class="text-h4">Child Care Operating Funding Program - {{ formattedProgramYear }}</div>
        <h2 class="my-4">Funding Agreement Change Notification</h2>
        <div class="text-h5" style="color: #003466">
          {{ userInfo.organizationName }}
        </div>
      </div>
      <ChangeNotificationDialogueContent />

      <div class="text-center mt-4 mb-8">
        For more information about reporting changes, visit the
        <a
          class="text-decoration-underline"
          target="_blank"
          rel="noopener noreferrer"
          href="https://www2.gov.bc.ca/gov/content/family-social-supports/caring-for-young-children/childcarebc-programs/child-care-operating-funding/report-changes "
        >
          Child Care Operating Funding Website </a
        >.
      </div>

      <NavButton :is-processing="processing" :is-next-displayed="true" @previous="previous" @next="next" />
    </v-form>
  </v-container>
</template>

<script>
import { mapActions, mapState } from 'pinia';
import { useAuthStore } from '@/store/auth.js';
import { useOrganizationStore } from '@/store/ccof/organization.js';
import { useReportChangesStore } from '@/store/reportChanges.js';

import { PATHS, CHANGE_TYPES, changeUrlGuid } from '@/utils/constants.js';
import { getProgramYearNameForNewChangeRequest } from '@/utils/common.js';
import NavButton from '@/components/util/NavButton.vue';
import { ORGANIZATION_PROVIDER_TYPES } from '@/utils/constants.js';
import alertMixin from '@/mixins/alertMixin.js';
import ChangeNotificationDialogueContent from '@/components/requestChanges/ChangeNotificationDialogueContent.vue';

export default {
  name: 'ChangeNotificationDialogue',
  components: { ChangeNotificationDialogueContent, NavButton },
  mixins: [alertMixin],
  data() {
    return {
      processing: false,
    };
  },
  computed: {
    ...mapState(useAuthStore, ['userInfo']),
    ...mapState(useOrganizationStore, ['organizationProviderType']),
    // Derived from the same resolved year as the change-request payload (incl. the
    // session fallback) so the displayed year always matches the year that gets saved.
    formattedProgramYear() {
      return getProgramYearNameForNewChangeRequest();
    },
  },
  created() {
    this.ORGANIZATION_PROVIDER_TYPES = ORGANIZATION_PROVIDER_TYPES;
  },
  methods: {
    ...mapActions(useReportChangesStore, ['createChangeRequest', 'setChangeRequestId', 'setChangeActionId']),
    previous() {
      this.$router.push(PATHS.ROOT.CHANGE_LANDING);
    },
    async createNewChangeRequest(changeType) {
      let newReq;
      try {
        newReq = await this.createChangeRequest(changeType);
      } catch {
        console.log('unable to create a new Req');
        this.setFailureAlert('An error occurred while creating a new change request. Please try again later.');
      }
      return newReq;
    },
    async next(changeActionId = null, changeRequestId = null) {
      this.processing = true;

      //create the change action first, then push it
      if (!changeActionId) {
        let newReq = await this.createNewChangeRequest('PDF_CHANGE');
        this.$router.push(
          changeUrlGuid(
            PATHS.CHANGE_NOTIFICATION_FORM,
            newReq?.changeRequestId,
            newReq?.changeActionId,
            CHANGE_TYPES.CHANGE_NOTIFICATION,
          ),
        );
      } else {
        this.setChangeRequestId(changeRequestId);
        this.setChangeActionId(changeActionId);
        this.$router.push(
          changeUrlGuid(
            PATHS.CHANGE_NOTIFICATION_FORM,
            changeRequestId,
            changeActionId,
            CHANGE_TYPES.CHANGE_NOTIFICATION,
          ),
        );
      }
    },
  },
};
</script>
