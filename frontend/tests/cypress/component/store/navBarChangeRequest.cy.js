import { useAppStore } from '@/store/app.js';
import { useApplicationStore } from '@/store/application.js';
import { useNavBarStore } from '@/store/navBar.js';
import { useReportChangesStore } from '@/store/reportChanges.js';
import { CHANGE_REQUEST_TYPES } from '@/utils/constants.js';

// The session is restored against the FUTURE application (latestProgramYearId prefers FUTURE),
// while the change request itself belongs to the CURRENT program year.
const FUTURE_PROGRAM_YEAR_ID = 'future-program-year-id';
const CURRENT_PROGRAM_YEAR_ID = 'current-program-year-id';
const CHANGE_REQUEST_ID = 'cr-1';

const EXISTING_FACILITY = { facilityId: 'facility-a', facilityName: 'Existing Facility' };
// Added through the NEW_FACILITY CR; its base funding is attached to the CURRENT application,
// so it only exists on that application's facility list.
const NEW_FACILITY = { facilityId: 'facility-new', facilityName: 'Facility Added Via CR' };

function setupStores() {
  return cy
    .setupPinia({
      initialState: {
        app: {
          programYearList: {
            list: [
              { programYearId: FUTURE_PROGRAM_YEAR_ID, name: '2027-2028', status: 'FUTURE', order: 7 },
              { programYearId: CURRENT_PROGRAM_YEAR_ID, name: '2026-2027', status: 'CURRENT', order: 6 },
            ],
          },
        },
        application: {
          programYearId: FUTURE_PROGRAM_YEAR_ID,
          programYearLabel: '2027-2028',
          applicationMap: new Map([
            [FUTURE_PROGRAM_YEAR_ID, { applicationId: 'app-future', facilityList: [EXISTING_FACILITY] }],
            [
              CURRENT_PROGRAM_YEAR_ID,
              { applicationId: 'app-current', facilityList: [EXISTING_FACILITY, NEW_FACILITY] },
            ],
          ]),
        },
        // what auth.getUserInfo() leaves behind after restoring the FUTURE application
        navBar: {
          userProfileList: [EXISTING_FACILITY],
          changeType: 'nf',
          changeRequestId: CHANGE_REQUEST_ID,
        },
        reportChanges: {
          changeRequestMap: new Map([
            [
              CHANGE_REQUEST_ID,
              {
                changeRequestId: CHANGE_REQUEST_ID,
                programYearId: CURRENT_PROGRAM_YEAR_ID,
                changeActions: [
                  {
                    changeActionId: 'ca-1',
                    changeType: CHANGE_REQUEST_TYPES.NEW_FACILITY,
                    newFacilities: [{ facilityId: NEW_FACILITY.facilityId }],
                  },
                ],
              },
            ],
          ]),
        },
      },
    })
    .then(() => ({
      appStore: useAppStore(),
      applicationStore: useApplicationStore(),
      navBarStore: useNavBarStore(),
      reportChangesStore: useReportChangesStore(),
    }));
}

describe('navBar store - loadChangeRequest', () => {
  it("restores the change request application's facility list so a new facility survives a refresh", () => {
    setupStores().then(({ applicationStore, navBarStore }) => {
      cy.wrap(navBarStore.loadChangeRequest(CHANGE_REQUEST_ID)).then(() => {
        // the session now points at the change request's program year and application
        expect(applicationStore.programYearId).to.eq(CURRENT_PROGRAM_YEAR_ID);
        expect(applicationStore.applicationId).to.eq('app-current');

        // and its facility list includes the facility added by the CR
        const facilityIds = navBarStore.userProfileList.map((facility) => facility.facilityId);
        expect(facilityIds).to.deep.eq([EXISTING_FACILITY.facilityId, NEW_FACILITY.facilityId]);

        // the 'nf' navigation is built from that list, so the new facility stays reachable
        const navBarIds = (navBarStore.navBarList || []).map((item) => item.facilityId);
        expect(navBarIds).to.deep.eq([NEW_FACILITY.facilityId]);
      });
    });
  });
});
