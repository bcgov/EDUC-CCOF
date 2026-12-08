import { CHANGE_TYPES, PATHS, changeUrlGuid } from '@/utils/constants.js';
import {
  CHANGE_ACTION_ID,
  CHANGE_REQUEST_ID,
  interceptCreateChangeRequest,
  mockJwtLifecycle,
  mountChangeNotificationDialogue,
} from './changeRequestTestHelpers.js';

const ORGANIZATION_NAME = 'TEST_ORG_NAME';

const createAuthStore = (extras) => {
  return {
    auth: {
      userInfo: {
        organizationName: ORGANIZATION_NAME,
      },
      ...extras,
    },
  };
};

describe('<ChangeNotificationDialogue />', () => {
  mockJwtLifecycle();

  it('should render default component content', () => {
    mountChangeNotificationDialogue({
      ...createAuthStore(),
    });

    cy.contains('div', 'Child Care Operating Funding Program');
    cy.contains('h2', 'Funding Agreement Change Notification');
    cy.contains(ORGANIZATION_NAME);
  });

  it('should render link to CCOF website', () => {
    mountChangeNotificationDialogue({
      ...createAuthStore(),
    });

    cy.contains('Child Care Operating Funding Website').should(
      'have.attr',
      'href',
      'https://www2.gov.bc.ca/gov/content/family-social-supports/caring-for-young-children/childcarebc-programs/child-care-operating-funding/report-changes ',
    );
  });

  it('should render change dialog content', () => {
    mountChangeNotificationDialogue({
      ...createAuthStore(),
    });

    cy.contains('li', 'Preschool age programs');
    cy.contains('li', 'School age programs');
  });

  it('should render `Next` button', () => {
    interceptCreateChangeRequest();
    mountChangeNotificationDialogue({
      ...createAuthStore(),
    });

    cy.contains('button', 'Next').click();
    cy.wait('@postChangeRequest');
    cy.get('@routerPush').should(
      'have.been.calledWith',
      changeUrlGuid(
        PATHS.CHANGE_NOTIFICATION_FORM,
        CHANGE_REQUEST_ID,
        CHANGE_ACTION_ID,
        CHANGE_TYPES.CHANGE_NOTIFICATION,
      ),
    );
  });

  it('should render `Back` button', () => {
    mountChangeNotificationDialogue({
      ...createAuthStore(),
    });

    cy.contains('button', 'Back').click();
    cy.get('@routerPush').should('have.been.calledWith', PATHS.ROOT.CHANGE_LANDING);
  });
});
