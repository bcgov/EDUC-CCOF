import { StatusCodes } from 'http-status-codes';

import ChangeNotificationDialogue from '@/components/requestChanges/ChangeNotificationDialogue.vue';
import vuetify from '@/plugins/vuetify';
import { ApiRoutes } from '@/utils/constants.js';

export const CHANGE_REQUEST_ID = '000';
export const CHANGE_ACTION_ID = '111';

/**
 * Shared scaffolding for the ChangeNotificationDialogue specs so the mount, intercept and
 * session hooks live in one place instead of being copy-pasted into every spec.
 */
export function interceptCreateChangeRequest() {
  const body = { changeRequestId: CHANGE_REQUEST_ID, changeActionId: CHANGE_ACTION_ID };
  cy.intercept('POST', ApiRoutes.CHANGE_REQUEST_DOCUMENTS, { statusCode: StatusCodes.OK, body }).as(
    'postChangeRequest',
  );
}

export function mountChangeNotificationDialogue(initialState = {}) {
  cy.setupPinia({ initialState, stubActions: false }).then((pinia) => {
    const routerPush = cy.stub().as('routerPush');
    const global = { plugins: [pinia, vuetify], mocks: { $router: { push: routerPush } } };
    cy.mount(ChangeNotificationDialogue, { global });
  });
}

// Registers the JWT session hooks around each test in the calling describe block.
export function mockJwtLifecycle() {
  beforeEach(() => cy.mockJwt());
  afterEach(() => cy.clearJwt());
}
