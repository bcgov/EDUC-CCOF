import RFILanding from '@/components/RFI/RFILanding.vue';
import vuetify from '@/plugins/vuetify';
import { useAppStore } from '@/store/app.js';
import { useNavBarStore } from '@/store/navBar.js';
import { ApiRoutes, APPLICATION_STATUSES, DOCUMENT_TYPES } from '@/utils/constants.js';

const applicationId = 'application-1';
const ccfriApplicationId = 'ccfri-1';
const facilityId = 'facility-1';
const programYearId = 'program-year-1';

const savedDocuments = [
  {
    annotationid: 'annotation-ec',
    filename: 'saved-ec.pdf',
    description: 'EC doc',
    documentType: DOCUMENT_TYPES.RFI_EC,
    ccof_facility: facilityId,
  },
  {
    annotationid: 'annotation-dcswi',
    filename: 'saved-dcswi.pdf',
    documentType: DOCUMENT_TYPES.RFI_DCSWI,
    ccof_facility: facilityId,
  },
  {
    annotationid: 'annotation-other-facility',
    filename: 'other-facility.pdf',
    documentType: DOCUMENT_TYPES.RFI_EC,
    ccof_facility: 'facility-2',
  },
  {
    annotationid: 'annotation-afs',
    filename: 'afs.pdf',
    documentType: DOCUMENT_TYPES.APPLICATION_AFS,
    ccof_facility: facilityId,
  },
];

const emptyRfi = {
  expansionList: [],
  wageList: [],
  fundingList: [],
  expenseList: [],
  indigenousExpenseList: [],
  inclusionExpenseList: [],
};

function buildInitialState({
  applicationOverrides = {},
  facilityOverrides = {},
  navBarOverrides = {},
  rfi = emptyRfi,
} = {}) {
  return {
    app: { programYearList: { list: [{ programYearId }] } },
    application: {
      applicationId,
      programYearId,
      applicationStatus: APPLICATION_STATUSES.DRAFT,
      ...applicationOverrides,
    },
    navBar: {
      navBarList: [{ ccfriApplicationId, facilityId, facilityName: 'Facility', ...facilityOverrides }],
      ...navBarOverrides,
    },
    rfiApp: {
      rfiStore: { [ccfriApplicationId]: structuredClone(rfi) },
      rfiModel: structuredClone(rfi),
      loadedModel: structuredClone(rfi),
    },
  };
}

function interceptDocuments(documents = savedDocuments, rfi = emptyRfi) {
  cy.intercept('GET', `${ApiRoutes.APPLICATION_RFI}/${ccfriApplicationId}/rfi`, { statusCode: 200, body: rfi });
  cy.intercept('POST', `${ApiRoutes.APPLICATION_RFI}/${ccfriApplicationId}/rfi`, {
    statusCode: 200,
    body: { friApplicationGuid: 'rfi-1' },
  });
  cy.intercept('GET', `${ApiRoutes.SUPPORTING_DOCUMENT_UPLOAD}/${applicationId}`, {
    statusCode: 200,
    body: documents,
  }).as('getDocuments');
}

function mountRFILanding(initialState = buildInitialState()) {
  return cy.setupPinia({ initialState, stubActions: false }).then((pinia) =>
    cy
      .mount(RFILanding, {
        global: {
          plugins: [pinia, vuetify],
          mocks: {
            $route: { params: { urlGuid: ccfriApplicationId } },
            $router: { push: cy.stub().as('routerPush') },
          },
        },
      })
      .then(({ wrapper }) =>
        // Wait for the initial load to finish, as users only see the form after it does.
        cy
          .wrap(wrapper.vm)
          .should((vm) => expect(vm.loading).to.equal(false))
          .then(() => wrapper.vm),
      ),
  );
}

function pdfFile(name) {
  return new File(['test'], name, { type: 'application/pdf' });
}

function addFileRow(vm, documentType, id, file, description = '') {
  vm.addRFIDocumentRow({ id, documentType, file: null, description: '', isValidFile: true });
  if (file) {
    vm.updateRFIDocument({ id, documentType, file, isValidFile: true });
  }
  if (description) {
    vm.updateRFIDocument({ id, documentType, description });
  }
}

describe('<RFILanding /> document handling', () => {
  beforeEach(() => cy.mockJwt());
  it('should load saved documents for the current facility into the matching question set', () => {
    interceptDocuments();
    mountRFILanding().then((vm) => {
      cy.wait('@getDocuments');
      cy.wrap(vm).should((component) => {
        expect(component.rfiDocuments[DOCUMENT_TYPES.RFI_EC].map((d) => d.annotationid)).to.deep.equal([
          'annotation-ec',
        ]);
        expect(component.rfiDocuments[DOCUMENT_TYPES.RFI_DCSWI].map((d) => d.annotationid)).to.deep.equal([
          'annotation-dcswi',
        ]);
        expect(component.rfiDocuments[DOCUMENT_TYPES.RFI_PSE]).to.have.length(0);
      });
    });
  });

  it('should upload one request per file across question sets and skip empty rows', () => {
    interceptDocuments([]);
    cy.intercept('POST', ApiRoutes.SUPPORTING_DOCUMENT_UPLOAD, { statusCode: 200 }).as('uploadDocument');
    mountRFILanding().then((vm) => {
      cy.wait('@getDocuments');
      cy.then(() => {
        addFileRow(vm, DOCUMENT_TYPES.RFI_EC, 'row-ec', pdfFile('ec.pdf'), 'EC description');
        addFileRow(vm, DOCUMENT_TYPES.RFI_DCSWI, 'row-dcswi', pdfFile('dcswi.pdf'));
        addFileRow(vm, DOCUMENT_TYPES.RFI_ACCUP, 'row-accup', pdfFile('accup.pdf'));
        addFileRow(vm, DOCUMENT_TYPES.RFI_PSE, 'row-empty', null);
        return vm.save(true);
      });
      cy.get('@uploadDocument.all').should('have.length', 3);
      cy.get('@uploadDocument.all').then((calls) => {
        const payloads = calls.map((call) => call.request.body);
        payloads.forEach((payload) => {
          expect(payload).to.have.length(1);
          expect(payload[0].ccof_applicationid).to.equal(applicationId);
          expect(payload[0].ccof_facility).to.equal(facilityId);
        });
        const bySubject = Object.fromEntries(payloads.map(([doc]) => [doc.subject, doc]));
        expect(bySubject[DOCUMENT_TYPES.RFI_EC].filename).to.equal('ec.pdf');
        expect(bySubject[DOCUMENT_TYPES.RFI_EC].notetext).to.equal('EC description');
        expect(bySubject[DOCUMENT_TYPES.RFI_DCSWI].filename).to.equal('dcswi.pdf');
        expect(bySubject[DOCUMENT_TYPES.RFI_ACCUP].filename).to.equal('accup.pdf');
        expect(bySubject[DOCUMENT_TYPES.RFI_PSE]).to.equal(undefined);
      });
      cy.then(() => {
        const appStore = useAppStore();
        expect(appStore.addAlertNotification).to.have.been.calledWithMatch({
          text: 'Success! Request for Information has been saved.',
        });
        expect(vm.rfiDocuments[DOCUMENT_TYPES.RFI_PSE]).to.have.length(0);
      });
    });
  });

  it('should delete a saved document by its annotation id when saved', () => {
    interceptDocuments();
    cy.intercept('DELETE', ApiRoutes.DOCUMENT, { statusCode: 200 }).as('deleteDocument');
    mountRFILanding().then((vm) => {
      cy.wait('@getDocuments');
      cy.then(() => {
        vm.deleteRFIDocument(vm.rfiDocuments[DOCUMENT_TYPES.RFI_EC][0]);
        expect(vm.rfiDocuments[DOCUMENT_TYPES.RFI_EC]).to.have.length(0);
        return vm.save(false);
      });
      cy.wait('@deleteDocument').its('request.body').should('deep.equal', ['annotation-ec']);
      cy.then(() => expect(vm.documentsToDelete).to.have.length(0));
    });
  });

  it('should keep a document hidden and queued when its delete fails', () => {
    interceptDocuments();
    cy.intercept('DELETE', ApiRoutes.DOCUMENT, { statusCode: 500 }).as('deleteDocument');
    mountRFILanding().then((vm) => {
      cy.wait('@getDocuments');
      cy.then(() => {
        vm.deleteRFIDocument(vm.rfiDocuments[DOCUMENT_TYPES.RFI_EC][0]);
        return vm.save(true);
      });
      cy.then(() => {
        expect(vm.rfiDocuments[DOCUMENT_TYPES.RFI_EC]).to.have.length(0);
        expect(vm.documentsToDelete).to.deep.equal(['annotation-ec']);
        expect(vm.processing).to.equal(false);
        expect(useAppStore().addAlertNotification).to.have.been.calledWithMatch({
          text: 'Request for Information has been saved, but 1 document(s) could not be deleted. Please try again.',
        });
      });
    });
  });

  it('should save the RFI, warn about the failed file and keep it on screen when an upload fails', () => {
    interceptDocuments([]);
    cy.intercept('POST', ApiRoutes.SUPPORTING_DOCUMENT_UPLOAD, (req) => {
      req.reply({ statusCode: req.body[0].filename === 'bad.pdf' ? 500 : 200 });
    }).as('uploadDocument');
    mountRFILanding().then((vm) => {
      cy.wait('@getDocuments');
      cy.then(() => {
        addFileRow(vm, DOCUMENT_TYPES.RFI_EC, 'row-good', pdfFile('good.pdf'));
        addFileRow(vm, DOCUMENT_TYPES.RFI_DCSWI, 'row-bad', pdfFile('bad.pdf'));
        return vm.save(true);
      });
      cy.then(() => {
        const appStore = useAppStore();
        expect(appStore.addAlertNotification).to.have.been.calledWithMatch({
          text: 'Request for Information has been saved, but the following documents could not be saved: bad.pdf. Please try again.',
        });
        expect(appStore.addAlertNotification).to.not.have.been.calledWithMatch({
          text: 'Success! Request for Information has been saved.',
        });
        expect(vm.rfiDocuments[DOCUMENT_TYPES.RFI_DCSWI].map((d) => d.id)).to.deep.equal(['row-bad']);
      });
    });
  });

  it('should prefix file names with MTFI_ for mid-term fee increase change requests', () => {
    interceptDocuments([]);
    cy.intercept('POST', ApiRoutes.SUPPORTING_DOCUMENT_UPLOAD, { statusCode: 200 }).as('uploadDocument');
    mountRFILanding(buildInitialState({ navBarOverrides: { changeType: 'mtfi' } })).then((vm) => {
      cy.wait('@getDocuments');
      cy.then(() => {
        addFileRow(vm, DOCUMENT_TYPES.RFI_EC, 'row-ec', pdfFile('ec.pdf'));
        return vm.save(false);
      });
      cy.wait('@uploadDocument').its('request.body.0.filename').should('equal', 'MTFI_ec.pdf');
    });
  });

  it('should not upload or delete documents when the RFI is read only', () => {
    interceptDocuments();
    cy.intercept('POST', ApiRoutes.SUPPORTING_DOCUMENT_UPLOAD, cy.spy().as('uploadSpy'));
    cy.intercept('DELETE', ApiRoutes.DOCUMENT, cy.spy().as('deleteSpy'));
    mountRFILanding(
      buildInitialState({ applicationOverrides: { applicationStatus: APPLICATION_STATUSES.SUBMITTED } }),
    ).then((vm) => {
      cy.wait('@getDocuments');
      cy.then(() => {
        addFileRow(vm, DOCUMENT_TYPES.RFI_EC, 'row-ec', pdfFile('ec.pdf'));
        vm.documentsToDelete.push('annotation-ec');
        return vm.save(false);
      });
      cy.get('@uploadSpy').should('not.have.been.called');
      cy.get('@deleteSpy').should('not.have.been.called');
    });
  });

  it('should keep previously uploaded documents and allow uploads when the RFI is unlocked', () => {
    interceptDocuments();
    cy.intercept('POST', ApiRoutes.SUPPORTING_DOCUMENT_UPLOAD, { statusCode: 200 }).as('uploadDocument');
    mountRFILanding(
      buildInitialState({
        applicationOverrides: { applicationStatus: APPLICATION_STATUSES.SUBMITTED },
        facilityOverrides: { unlockRfi: true },
      }),
    ).then((vm) => {
      cy.wait('@getDocuments');
      cy.then(() => {
        expect(vm.rfiDocuments[DOCUMENT_TYPES.RFI_EC]).to.have.length(1);
        addFileRow(vm, DOCUMENT_TYPES.RFI_EC, 'row-ec', pdfFile('new-ec.pdf'));
        return vm.save(false);
      });
      cy.wait('@uploadDocument').its('request.body.0.filename').should('equal', 'new-ec.pdf');
    });
  });

  it('should keep the Next button enabled when an optional document row is left empty', () => {
    const answeredNo = {
      expansionList: [],
      wageList: [],
      fundingList: [],
      expenseList: [],
      indigenousExpenseList: [],
      inclusionExpenseList: [],
      exceptionalCircumstances: 0,
      feeIncreaseDueToWage: 0,
      feeIncreaseExtendedHours: 0,
      IndigenousConnection: 0,
      inclusionEligibleExpenseAndPolicy: 0,
      underservedPop: 0,
    };
    interceptDocuments([], answeredNo);
    mountRFILanding(buildInitialState({ rfi: answeredNo })).then((vm) => {
      cy.wait('@getDocuments');
      cy.then(() => vm.$refs.form.validate());
      cy.wrap(vm).its('isFormComplete').should('equal', true);
      cy.then(() => {
        Object.keys(vm.rfiDocuments).forEach((documentType, index) =>
          addFileRow(vm, documentType, `row-empty-${index}`, null),
        );
      });
      cy.then(() => vm.$refs.form.validate());
      cy.wrap(vm).its('isFormComplete').should('equal', true);
    });
  });

  it('should keep a document row added while a save is in progress', () => {
    interceptDocuments([]);
    cy.intercept('POST', ApiRoutes.SUPPORTING_DOCUMENT_UPLOAD, { statusCode: 200, delay: 1000 }).as('uploadDocument');
    mountRFILanding().then((vm) => {
      let savePromise;
      cy.wait('@getDocuments');
      cy.then(() => {
        addFileRow(vm, DOCUMENT_TYPES.RFI_EC, 'row-first', pdfFile('first.pdf'));
        savePromise = vm.save(false);
      });
      cy.wait(200);
      cy.then(() => addFileRow(vm, DOCUMENT_TYPES.RFI_DCSWI, 'row-late', pdfFile('late.pdf')));
      cy.then(() => savePromise);
      cy.then(() => {
        expect(vm.rfiDocuments[DOCUMENT_TYPES.RFI_DCSWI].map((d) => d.id)).to.deep.equal(['row-late']);
        expect(vm.rfiDocuments[DOCUMENT_TYPES.RFI_DCSWI][0].file.name).to.equal('late.pdf');
      });
      cy.get('@uploadDocument.all').should('have.length', 1);
    });
  });

  it('should run only one save at a time when several saves are requested', () => {
    interceptDocuments([]);
    cy.intercept('POST', ApiRoutes.SUPPORTING_DOCUMENT_UPLOAD, { statusCode: 200, delay: 500 }).as('uploadDocument');
    mountRFILanding().then((vm) => {
      cy.wait('@getDocuments');
      cy.then(() => {
        addFileRow(vm, DOCUMENT_TYPES.RFI_EC, 'row-ec', pdfFile('ec.pdf'));
        return Promise.all([vm.save(false), vm.save(false), vm.save(false)]);
      });
      cy.get('@uploadDocument.all').should('have.length', 1);
      cy.then(() => expect(vm.savePromise).to.equal(null));
    });
  });

  it('should upload every queued file to the facility the save started on', () => {
    interceptDocuments([]);
    cy.intercept('POST', ApiRoutes.SUPPORTING_DOCUMENT_UPLOAD, { statusCode: 200, delay: 500 }).as('uploadDocument');
    mountRFILanding().then((vm) => {
      let savePromise;
      cy.wait('@getDocuments');
      cy.then(() => {
        ['a', 'b', 'c', 'd', 'e'].forEach((name) =>
          addFileRow(vm, DOCUMENT_TYPES.RFI_EC, `row-${name}`, pdfFile(`${name}.pdf`)),
        );
        savePromise = vm.save(false);
      });
      cy.wait(100);
      cy.then(() => {
        useNavBarStore().navBarList[0].facilityId = 'facility-2';
      });
      cy.then(() => savePromise);
      cy.get('@uploadDocument.all').then((calls) => {
        expect(calls).to.have.length(5);
        calls.forEach((call) => expect(call.request.body[0].ccof_facility).to.equal(facilityId));
      });
    });
  });

  it('should wait for a running save before switching to another facility', () => {
    interceptDocuments([]);
    cy.intercept('POST', ApiRoutes.SUPPORTING_DOCUMENT_UPLOAD, { statusCode: 200, delay: 500 }).as('uploadDocument');
    mountRFILanding().then((vm) => {
      const next = cy.stub().as('next');
      let guardPromise;
      cy.wait('@getDocuments');
      cy.then(() => {
        addFileRow(vm, DOCUMENT_TYPES.RFI_EC, 'row-ec', pdfFile('ec.pdf'));
        vm.save(false);
        guardPromise = RFILanding.beforeRouteUpdate.call(vm, {}, {}, next);
      });
      cy.get('@next').should('not.have.been.called');
      cy.then(() => guardPromise);
      cy.get('@next').should('have.been.calledOnce');
      cy.get('@uploadDocument.all').should('have.length', 1);
    });
  });

  it('should save pending documents before switching to another facility without clicking Save', () => {
    interceptDocuments([]);
    cy.intercept('POST', ApiRoutes.SUPPORTING_DOCUMENT_UPLOAD, { statusCode: 200 }).as('uploadDocument');
    cy.intercept('DELETE', ApiRoutes.DOCUMENT, { statusCode: 200 }).as('deleteDocument');
    mountRFILanding().then((vm) => {
      const next = cy.stub().as('next');
      cy.wait('@getDocuments');
      cy.then(() => {
        addFileRow(vm, DOCUMENT_TYPES.RFI_EC, 'row-ec', pdfFile('ec.pdf'));
        vm.documentsToDelete.push('annotation-old');
        return RFILanding.beforeRouteUpdate.call(vm, {}, {}, next);
      });
      cy.wait('@uploadDocument').its('request.body.0.ccof_facility').should('equal', facilityId);
      cy.wait('@deleteDocument').its('request.body').should('deep.equal', ['annotation-old']);
      cy.get('@next').should('have.been.calledOnce');
    });
  });

  it('should warn and not upload again when the document list cannot be refreshed after an upload', () => {
    interceptDocuments([]);
    cy.intercept('POST', ApiRoutes.SUPPORTING_DOCUMENT_UPLOAD, { statusCode: 200 }).as('uploadDocument');
    mountRFILanding().then((vm) => {
      cy.wait('@getDocuments');
      cy.intercept('GET', `${ApiRoutes.SUPPORTING_DOCUMENT_UPLOAD}/${applicationId}`, { statusCode: 500 });
      cy.then(() => {
        addFileRow(vm, DOCUMENT_TYPES.RFI_EC, 'row-ec', pdfFile('ec.pdf'));
        return vm.save(true);
      });
      cy.then(() => {
        const appStore = useAppStore();
        expect(appStore.addAlertNotification).to.have.been.calledWithMatch({
          text: 'Request for Information has been saved, but the document list could not be refreshed. Please reload the page.',
        });
        expect(vm.rfiDocuments[DOCUMENT_TYPES.RFI_EC][0].uploaded).to.equal(true);
        return vm.save(false);
      });
      cy.get('@uploadDocument.all').should('have.length', 1);
    });
  });
});
