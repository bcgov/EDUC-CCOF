import RFIDocumentUpload from '@/components/RFI/RFIDocumentUpload.vue';
import vuetify from '@/plugins/vuetify';
import { APPLICATION_STATUSES, DOCUMENT_TYPES } from '@/utils/constants.js';

const savedDocument = {
  id: 'annotation-1',
  annotationid: 'annotation-1',
  filename: 'saved-receipt.pdf',
  description: 'Saved description',
  documentType: DOCUMENT_TYPES.RFI_EC,
};

function mountWithPinia({ initialState = {}, props = {} } = {}) {
  cy.setupPinia({ initialState, stubActions: false }).then((pinia) => {
    cy.mount(RFIDocumentUpload, {
      global: {
        plugins: [pinia, vuetify],
      },
      props: {
        currentFacility: { facilityId: 'facility-1' },
        rFIType: DOCUMENT_TYPES.RFI_EC,
        rFIDocuments: [],
        onAddRFIRow: cy.spy().as('addRFIRow'),
        onUpdateRFIDocument: cy.spy().as('updateRFIDocument'),
        onDeleteRFIDocument: cy.spy().as('deleteRFIDocument'),
        ...props,
      },
    });
  });
}

function newRow(id = 'row-1') {
  return { id, documentType: DOCUMENT_TYPES.RFI_EC, file: null, description: '', isValidFile: true };
}

describe('<RFIDocumentUpload />', () => {
  it('should emit a new optional row with a unique id when Add File is clicked', () => {
    mountWithPinia();
    cy.contains('button', 'Add File').click();
    cy.contains('button', 'Add File').click();
    cy.get('@addRFIRow').should('have.been.calledTwice');
    cy.get('@addRFIRow').then((spy) => {
      const [first] = spy.firstCall.args;
      const [second] = spy.secondCall.args;
      expect(first.documentType).to.equal(DOCUMENT_TYPES.RFI_EC);
      expect(first.file).to.equal(null);
      expect(first.id).to.not.equal(second.id);
    });
  });

  it('should not show a required error for a row without a file', () => {
    mountWithPinia({ props: { rFIDocuments: [newRow()] } });
    cy.get('input[type="file"]').should('exist');
    cy.contains('This is required').should('not.exist');
  });

  it('should emit the selected file for the row it was selected in', () => {
    mountWithPinia({ props: { rFIDocuments: [newRow('row-1'), newRow('row-2')] } });
    cy.get('input[type="file"]')
      .eq(1)
      .selectFile(
        { contents: Cypress.Buffer.from('test'), fileName: 'second.pdf', mimeType: 'application/pdf' },
        { force: true },
      );
    cy.get('@updateRFIDocument').should('have.been.called');
    cy.get('@updateRFIDocument').then((spy) => {
      const payload = spy.lastCall.args[0];
      expect(payload.id).to.equal('row-2');
      expect(payload.documentType).to.equal(DOCUMENT_TYPES.RFI_EC);
      expect(payload.file.name).to.equal('second.pdf');
      expect(payload.isValidFile).to.equal(true);
    });
  });

  it('should mark an unsupported file type as invalid', () => {
    mountWithPinia({ props: { rFIDocuments: [newRow()] } });
    cy.get('input[type="file"]').selectFile(
      { contents: Cypress.Buffer.from('test'), fileName: 'script.exe', mimeType: 'application/octet-stream' },
      { force: true },
    );
    cy.get('@updateRFIDocument').then((spy) => {
      expect(spy.lastCall.args[0].isValidFile).to.equal(false);
    });
  });

  it('should emit description changes for the row', () => {
    mountWithPinia({ props: { rFIDocuments: [newRow('row-1')] } });
    cy.get('input[placeholder="Enter a description (Optional)"]').type('A');
    cy.get('@updateRFIDocument').then((spy) => {
      expect(spy.lastCall.args[0]).to.deep.include({ id: 'row-1', description: 'A' });
    });
  });

  it('should show saved documents as text and emit delete', () => {
    mountWithPinia({ props: { rFIDocuments: [savedDocument] } });
    cy.contains(savedDocument.filename);
    cy.contains(savedDocument.description);
    cy.get('input[type="file"]').should('not.exist');
    cy.get('.delete-document').click();
    cy.get('@deleteRFIDocument').should('have.been.calledWith', savedDocument);
  });

  it('should disable Add File, inputs and delete while saving', () => {
    mountWithPinia({ props: { rFIDocuments: [newRow(), savedDocument], disabled: true } });
    cy.contains('button', 'Add File').should('be.disabled');
    cy.get('input[type="file"]').should('be.disabled');
    cy.get('.delete-document').should('have.class', 'v-icon--disabled');
  });

  it('should show an uploaded row as text without a delete icon', () => {
    const uploadedRow = { ...newRow(), file: new File(['x'], 'uploaded.pdf'), uploaded: true };
    mountWithPinia({ props: { rFIDocuments: [uploadedRow] } });
    cy.contains('uploaded.pdf');
    cy.get('input[type="file"]').should('not.exist');
    cy.get('.delete-document').should('not.exist');
  });

  it('should hide Add File and delete when the application is submitted', () => {
    mountWithPinia({
      initialState: { application: { applicationStatus: APPLICATION_STATUSES.SUBMITTED } },
      props: { rFIDocuments: [savedDocument] },
    });
    cy.contains(savedDocument.filename);
    cy.contains('button', 'Add File').should('not.exist');
    cy.get('.delete-document').should('not.exist');
  });

  it('should allow editing when the RFI is unlocked on a submitted application', () => {
    mountWithPinia({
      initialState: { application: { applicationStatus: APPLICATION_STATUSES.SUBMITTED } },
      props: {
        currentFacility: { facilityId: 'facility-1', unlockRfi: true },
        rFIDocuments: [savedDocument],
      },
    });
    cy.contains(savedDocument.filename);
    cy.contains('button', 'Add File').should('exist');
    cy.get('.delete-document').should('exist');
  });
});
