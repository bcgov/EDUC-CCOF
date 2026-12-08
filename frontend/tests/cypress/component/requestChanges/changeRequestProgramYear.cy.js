import { StatusCodes } from 'http-status-codes';

import { useFacilityStore } from '@/store/ccof/facility.js';
import { useReportChangesStore } from '@/store/reportChanges.js';
import { ApiRoutes, CHANGE_TYPES, PATHS, changeUrlGuid } from '@/utils/constants.js';
import {
  CHANGE_ACTION_ID,
  CHANGE_REQUEST_ID,
  interceptCreateChangeRequest,
  mockJwtLifecycle,
  mountChangeNotificationDialogue,
} from './changeRequestTestHelpers.js';

// The provider has already submitted their renewal, so the session sits on the FUTURE program year.
const FUTURE_PROGRAM_YEAR_ID = 'future-program-year-id';
const FUTURE_APPLICATION_ID = 'future-application-id';
const CURRENT_PROGRAM_YEAR_ID = 'current-program-year-id';
const CURRENT_APPLICATION_ID = 'current-application-id';

const SESSION_PROGRAM_YEAR_LABEL = '2027-2028';
const CURRENT_PROGRAM_YEAR_LABEL = '2026-2027';

/**
 * Builds a store state where:
 *  - CMS has a CURRENT (26/27) and a FUTURE (27/28) program year
 *  - the session is loaded against the FUTURE year (latestProgramYearId prefers FUTURE)
 *  - the provider may or may not have an application for the CURRENT year
 */
function buildInitialState({ includeCurrentYearApplication = true, organizationId } = {}) {
  const applicationMap = new Map([[FUTURE_PROGRAM_YEAR_ID, { applicationId: FUTURE_APPLICATION_ID }]]);
  if (includeCurrentYearApplication) {
    applicationMap.set(CURRENT_PROGRAM_YEAR_ID, { applicationId: CURRENT_APPLICATION_ID });
  }

  return {
    auth: {
      userInfo: { organizationName: 'TEST_ORG_NAME' },
    },
    app: {
      programYearList: {
        list: [
          {
            programYearId: FUTURE_PROGRAM_YEAR_ID,
            name: SESSION_PROGRAM_YEAR_LABEL,
            status: 'FUTURE',
            order: 7,
            previousYearId: CURRENT_PROGRAM_YEAR_ID,
          },
          {
            programYearId: CURRENT_PROGRAM_YEAR_ID,
            name: CURRENT_PROGRAM_YEAR_LABEL,
            status: 'CURRENT',
            order: 6,
            previousYearId: null,
          },
        ],
      },
    },
    application: {
      programYearId: FUTURE_PROGRAM_YEAR_ID,
      applicationId: FUTURE_APPLICATION_ID,
      programYearLabel: SESSION_PROGRAM_YEAR_LABEL,
      applicationMap,
    },
    ...(organizationId ? { organization: { organizationId } } : {}),
  };
}

describe('Change Request Program Year', () => {
  mockJwtLifecycle();

  it('stamps a new "Report other changes" CR with the CMS Current program year and application', () => {
    interceptCreateChangeRequest();
    mountChangeNotificationDialogue(buildInitialState());

    // the heading must show the same year the request will be saved with
    cy.contains('.text-h4', `Child Care Operating Funding Program - ${CURRENT_PROGRAM_YEAR_LABEL}`);

    cy.contains('button', 'Next').click();

    cy.wait('@postChangeRequest').then(({ request }) => {
      expect(request.body.changeType).to.eq('PDF_CHANGE');
      expect(request.body.programYearId).to.eq(CURRENT_PROGRAM_YEAR_ID);
      expect(request.body.applicationId).to.eq(CURRENT_APPLICATION_ID);
    });

    cy.get('@routerPush').should(
      'have.been.calledWith',
      changeUrlGuid(PATHS.CHANGE_NOTIFICATION_FORM, CHANGE_REQUEST_ID, CHANGE_ACTION_ID, CHANGE_TYPES.CHANGE_NOTIFICATION),
    );
  });

  it('falls back to the session program year when the provider has no Current-year application', () => {
    interceptCreateChangeRequest();
    mountChangeNotificationDialogue(buildInitialState({ includeCurrentYearApplication: false }));

    // fallback: the heading shows the session year, matching the payload below
    cy.contains('.text-h4', `Child Care Operating Funding Program - ${SESSION_PROGRAM_YEAR_LABEL}`);

    cy.contains('button', 'Next').click();

    cy.wait('@postChangeRequest').then(({ request }) => {
      expect(request.body.changeType).to.eq('PDF_CHANGE');
      expect(request.body.programYearId).to.eq(FUTURE_PROGRAM_YEAR_ID);
      expect(request.body.applicationId).to.eq(FUTURE_APPLICATION_ID);
    });
  });

  it('leaves MTFI change requests on the session program year', () => {
    interceptCreateChangeRequest();
    mountChangeNotificationDialogue(buildInitialState());

    cy.then(() => useReportChangesStore().createChangeRequest('PARENT_FEE_CHANGE'));

    cy.wait('@postChangeRequest').then(({ request }) => {
      expect(request.body.changeType).to.eq('PARENT_FEE_CHANGE');
      expect(request.body.programYearId).to.eq(FUTURE_PROGRAM_YEAR_ID);
      expect(request.body.applicationId).to.eq(FUTURE_APPLICATION_ID);
    });
  });

  it('stamps an Add-New-Facility CR and its base funding application with the CMS Current program year', () => {
    cy.intercept('POST', `${ApiRoutes.CHANGE_REQUEST_NEW_FAC}`, {
      statusCode: StatusCodes.CREATED,
      body: { changeRequestId: 'cr-1', changeActionId: 'ca-1' },
    }).as('postNewFacilityChangeRequest');

    cy.intercept('POST', `${ApiRoutes.CHANGE_REQUEST_NEW_FAC}/ca-1`, {
      statusCode: StatusCodes.CREATED,
      body: {
        facilityId: 'facility-1',
        changeRequestNewFacilityId: 'crnf-1',
        ccofBaseFundingId: 'basefunding-1',
        ccofBaseFundingStatus: 'ACTIVE',
      },
    }).as('postNewFacility');

    mountChangeNotificationDialogue(buildInitialState({ organizationId: 'organization-1' }));

    cy.then(() => {
      const facilityStore = useFacilityStore();
      facilityStore.setFacilityModel({ facilityName: 'NEW TEST FACILITY' });
      return facilityStore.saveFacility({ isChangeRequest: true, changeRequestId: undefined });
    });

    cy.wait('@postNewFacilityChangeRequest').then(({ request }) => {
      expect(request.body.changeType).to.eq('NEW_FACILITY');
      expect(request.body.programYearId).to.eq(CURRENT_PROGRAM_YEAR_ID);
      expect(request.body.applicationId).to.eq(CURRENT_APPLICATION_ID);
    });

    // the new facility's base funding record attaches to this application
    cy.wait('@postNewFacility').then(({ request }) => {
      expect(request.body.applicationId).to.eq(CURRENT_APPLICATION_ID);
    });
  });
});
