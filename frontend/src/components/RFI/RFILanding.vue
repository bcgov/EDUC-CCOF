<template>
  <v-form ref="form" v-model="isValidForm" class="mx-8">
    <v-skeleton-loader
      v-if="isApplicationProcessing || loading"
      :loading="isApplicationProcessing || loading"
      type="table-tbody"
      class="mb-12"
    />
    <v-container v-else>
      <ApplicationPCFHeader
        page-title="Parent Fee Increase - Request for Information"
        :program-year="formattedProgramYear"
        :facility="currentFacility"
      />
      <div class="my-10">
        <p>
          You have entered a parent fee above the {{ formattedProgramYear }} fee increase limit. Fee increases over the
          limit will be assessed under the Parent Fee Increase Exceptions policy. See the
          <a :href="fundingUrl" target="_blank">Funding Guidelines</a> for more information.
        </p>
        <p>
          Complete this section to provide more information about your fee increase, or click “Back” to return to the
          previous page.
        </p>
      </div>
      <v-card elevation="6" class="my-10 rounded-lg">
        <p class="px-6 py-3 card-title font-weight-bold">Exceptional Circumstances</p>
        <div class="px-8 py-4">
          <p class="text-h6 text-primary">
            As outlined in the <a :href="fundingUrl" target="_blank">Funding Guidelines</a>, this exception applies to
            sudden and unexpected expenses that:
          </p>
          <ul v-if="showApplicationTemplateV1" class="ml-10 text-primary">
            <li>Are outside of the organization's control and/or outside of the scope of regular cost increases;</li>
            <li>Address an immediate health or safety concern or are needed for the facility to operate; and</li>
            <li>Occur within six months of the requested fee increase.</li>
          </ul>
          <ul v-else class="ml-10 text-primary">
            <li>are outside the organization's control and are not regular cost increases;</li>
            <li>address an immediate health or safety concern or are essential for the facility to operate; and</li>
            <li>occur within six months of the requested fee increase.</li>
          </ul>
          <div class="mt-6">
            <label for="exceptionalCircumstances">Is your fee increase due to an exceptional circumstance?</label>
            <v-radio-group
              id="exceptionalCircumstances"
              v-model="model.exceptionalCircumstances"
              class="radio-label"
              :disabled="isReadOnly"
              :rules="rules.required"
              inline
            >
              <v-radio label="Yes" :value="1" />
              <v-radio label="No" :value="0" />
            </v-radio-group>

            <template v-if="model?.exceptionalCircumstances === 1">
              <label for="circumstanceOccurWithin6Month">
                Does the exceptional circumstance occur within 6 months of the fee increase?
              </label>
              <v-radio-group
                id="circumstanceOccurWithin6Month"
                v-model.number="model.circumstanceOccurWithin6Month"
                class="radio-label"
                :disabled="isReadOnly"
                :rules="rules.required"
                inline
              >
                <v-radio
                  label="Yes"
                  :value="1"
                  @click="addObjToList(expenseObj, model.expenseList, model.expenseList.length > 0)"
                />
                <v-radio label="No" :value="0" />
              </v-radio-group>
            </template>
          </div>

          <template v-if="model?.exceptionalCircumstances === 1 && model.circumstanceOccurWithin6Month === 1">
            <div class="my-2">
              <p class="text-h5 text-primary my-2">Expense Information</p>
              <AppAlertBanner type="info" class="my-2">
                <strong>
                  Note: See the <a :href="fundingUrl" target="_blank">Funding Guidelines</a> for the list of eligible
                  expenses
                </strong>
              </AppAlertBanner>

              <div>
                <v-row class="hidden-sm-and-down">
                  <v-col cols="1" class="close-column" />
                  <v-col cols="12" md="3">
                    <h3 class="text-center">Expense Description</h3>
                  </v-col>
                  <v-col cols="12" md="3">
                    <h3 class="text-center">Date of expense</h3>
                  </v-col>
                  <v-col cols="12" md="3">
                    <h3 class="text-center">Payment frequency details</h3>
                  </v-col>
                  <v-col cols="12" md>
                    <h3 class="text-center">Expense amount</h3>
                  </v-col>
                </v-row>

                <v-row v-for="(expense, index) in model.expenseList" :key="expense.id">
                  <v-col cols="1" class="close-column">
                    <v-icon
                      :disabled="isReadOnly"
                      size="large"
                      color="#003366"
                      class="mt-md-4"
                      @click="removeObjFromList(index, model.expenseList)"
                    >
                      mdi-close
                    </v-icon>
                  </v-col>
                  <v-col cols="12" md="3">
                    <v-text-field
                      v-model="expense.description"
                      :disabled="isReadOnly"
                      :rules="rules.required"
                      label="Description"
                      variant="outlined"
                      clearable
                    />
                  </v-col>
                  <v-col cols="12" md="3">
                    <AppDateInput
                      v-model="expense.date"
                      :rules="rules.required"
                      :disabled="isReadOnly"
                      :hide-details="isReadOnly"
                      label="Date"
                      clearable
                    />
                  </v-col>
                  <v-col cols="12" md="3">
                    <v-select
                      v-model="expense.frequency"
                      :disabled="isReadOnly"
                      :items="FREQUENCIES"
                      label="Expense Frequency"
                      variant="outlined"
                      :rules="rules.required"
                    />
                  </v-col>
                  <v-col cols="12" md>
                    <v-text-field
                      v-model.number="expense.expense"
                      :disabled="isReadOnly"
                      type="number"
                      variant="outlined"
                      :rules="rules.required"
                      prefix="$"
                      label="Expense"
                      @wheel="$event.target.blur()"
                      @update:model-value="convertBlankNumberToNull(expense, 'expense')"
                    />
                  </v-col>
                </v-row>
                <!-- end v for-->

                <AppButton
                  id="ec-add-expense-button"
                  :disabled="isReadOnly"
                  :primary="false"
                  size="medium"
                  @click="addObjToList(expenseObj, model.expenseList)"
                >
                  Add Expense
                </AppButton>
              </div>
              <div class="mt-8">
                <label for="textArea"> Please describe the reason for each expense listed above. </label>
                <v-textarea
                  id="textArea"
                  v-model="model.expenseInformationNote"
                  :disabled="isReadOnly"
                  :rules="rules.required"
                  placeholder="Describe Here"
                  variant="outlined"
                />
              </div>
            </div>

            <RFIDocumentUpload
              :current-facility="currentFacility"
              :r-f-i-type="DOCUMENT_TYPES.RFI_EC"
              :r-f-i-documents="rfiDocuments[DOCUMENT_TYPES.RFI_EC]"
              :disabled="processing"
              @delete-r-f-i-document="deleteRFIDocument"
              @add-r-f-i-row="addRFIDocumentRow"
              @update-r-f-i-document="updateRFIDocument"
            />

            <div class="my-4">
              <p v-if="isApplicationTemplateV4OrHigher" class="text-h5 text-primary my-2">Other Sources of Funding</p>
              <p v-else class="text-h5 text-primary my-2">Other Sources of Ministry Funding</p>
              <div>
                <label v-if="isApplicationTemplateV4OrHigher" for="q3">
                  Have you applied for any other sources of Ministry Funding (e.g. BC Maintenance Fund, Start-Up Grants)
                  or submitted an insurance claim for any of the expenses you listed?
                </label>
                <label v-else for="q3">
                  Have you applied for any other sources of Ministry Funding (e.g. BC Maintenance Fund, Start-Up Grants)
                  for any of the expenses you listed?
                </label>
                <v-radio-group
                  v-model="model.q3"
                  class="radio-label"
                  :disabled="isReadOnly"
                  :rules="rules.required"
                  inline
                >
                  <v-radio
                    label="Yes"
                    :value="1"
                    @click="addObjToList(fundingObj, model.fundingList, model.fundingList.length > 0)"
                  />
                  <v-radio label="No" :value="0" />
                </v-radio-group>

                <template v-if="model.q3 === 1">
                  <v-row class="hidden-lg-and-down">
                    <v-col cols="1" class="close-column" />
                    <v-col cols="12" xl="3">
                      <h3 class="text-center">{{ fundingProgramLabel }}</h3>
                    </v-col>
                    <v-col cols="12" xl="2">
                      <h3 class="text-center">
                        {{ isApplicationTemplateV4OrHigher ? 'Application/Claim Date' : 'Application Date' }}
                      </h3>
                    </v-col>
                    <v-col cols="12" xl="2">
                      <h3 class="text-center">
                        {{ isApplicationTemplateV4OrHigher ? 'Status of Application/Claim' : 'Status of Application' }}
                      </h3>
                    </v-col>
                    <v-col cols="12" xl="2">
                      <h3 class="text-center">Amount Received</h3>
                    </v-col>
                    <v-col cols="12" xl>
                      <h3 class="text-center">Expense(s)</h3>
                    </v-col>
                  </v-row>

                  <v-row v-for="(fundInfo, index) in model.fundingList" :key="fundInfo.id">
                    <v-col cols="1" class="close-column">
                      <v-icon
                        :disabled="isReadOnly"
                        size="large"
                        color="#003366"
                        class="mt-xl-4"
                        @click="removeObjFromList(index, model.fundingList)"
                      >
                        mdi-close
                      </v-icon>
                    </v-col>
                    <v-col cols="12" xl="3">
                      <v-text-field
                        v-model="fundInfo.fundingProgram"
                        :disabled="isReadOnly"
                        :label="fundingProgramLabel"
                        variant="outlined"
                        clearable
                        :rules="rules.required"
                      />
                    </v-col>
                    <v-col cols="12" xl="2">
                      <AppDateInput
                        v-model="fundInfo.date"
                        :rules="rules.required"
                        :disabled="isReadOnly"
                        :hide-details="isReadOnly"
                        label="Date"
                        clearable
                      />
                    </v-col>
                    <v-col cols="12" xl="2">
                      <v-text-field
                        v-model="fundInfo.status"
                        :disabled="isReadOnly"
                        label="Status"
                        variant="outlined"
                        clearable
                        :rules="rules.required"
                      />
                    </v-col>
                    <v-col cols="12" xl="2">
                      <v-text-field
                        v-model.number="fundInfo.amount"
                        :disabled="isReadOnly"
                        variant="outlined"
                        :rules="rules.required"
                        label="Amount Received"
                        type="number"
                        prefix="$"
                        @wheel="$event.target.blur()"
                        @update:model-value="convertBlankNumberToNull(fundInfo, 'amount')"
                      />
                    </v-col>
                    <v-col cols="12" xl>
                      <v-text-field
                        v-model.number="fundInfo.expenses"
                        :disabled="isReadOnly"
                        type="number"
                        prefix="$"
                        label="Expense"
                        variant="outlined"
                        clearable
                        :rules="rules.required"
                        @wheel="$event.target.blur()"
                        @update:model-value="convertBlankNumberToNull(fundInfo, 'expenses')"
                      />
                    </v-col>
                  </v-row>
                  <!-- end v for-->

                  <AppButton
                    id="add-funding-button"
                    :disabled="isReadOnly"
                    :primary="false"
                    size="medium"
                    @click="addObjToList(fundingObj, model.fundingList)"
                  >
                    Add Funding
                  </AppButton>
                </template>
              </div>
            </div>
          </template>
        </div>
      </v-card>

      <!--end show if yes / yes selected-->

      <!--end page 1 RFI landing-->

      <v-card elevation="6" class="my-10 rounded-lg">
        <p class="px-6 py-3 card-title font-weight-bold">Direct Care Staff Wage Increases</p>
        <div class="px-8 py-4">
          <AppAlertBanner type="info" class="my-2">
            <strong>
              Note: If your facility has ECE employees eligible for ECE Wage Enhancement (ECE-WE), you must apply for
              ECE-WE before being approved for a fee increase under this policy.
            </strong>
          </AppAlertBanner>

          <p class="text-h6 text-primary my-8">
            This exception applies to wage increases for Direct Care Staff employed at the facility on a full-time,
            part-time or casual basis. Direct Care Staff are staff who spend at least 50% of their working time directly
            responsible for and engaged in the care and supervision of children at the facility.
          </p>
          <div>
            <label for="feeIncreaseDueToWage">Is your fee increase due to a wage increase for Direct Care Staff?</label>
            <v-radio-group
              id="feeIncreaseDueToWage"
              v-model="model.feeIncreaseDueToWage"
              class="radio-label"
              :disabled="isReadOnly"
              :rules="rules.required"
              inline
            >
              <v-radio
                label="Yes"
                :value="1"
                @click="addObjToList(wageObj, model.wageList, model.wageList.length > 0)"
              />
              <v-radio label="No" :value="0" />
            </v-radio-group>

            <template v-if="model?.feeIncreaseDueToWage === 1">
              <template v-if="getLanguageYearLabel === PROGRAM_YEAR_LANGUAGE_TYPES.HISTORICAL">
                <label for="increaseInWriting">
                  Was the wage increase committed to (in writing) before the January 2022 release of the Funding
                  Guidelines?
                </label>
                <v-radio-group
                  id="increaseInWriting"
                  v-model="model.increaseInWriting"
                  class="radio-label"
                  :disabled="isReadOnly"
                  :rules="rules.required"
                  inline
                >
                  <v-radio label="Yes" :value="1" />
                  <v-radio label="No" :value="0" />
                </v-radio-group>
              </template>

              <label for="isBargainingAgreement">
                Is the wage increase part of a collective bargaining agreement for Direct Care Staff at the facility?
              </label>
              <v-radio-group
                id="isBargainingAgreement"
                v-model="model.isBargainingAgreement"
                class="radio-label"
                :disabled="isReadOnly"
                :rules="rules.required"
                inline
              >
                <v-radio label="Yes" :value="1" />
                <v-radio label="No" :value="0" />
              </v-radio-group>

              <label for="lossOfCareStaff">
                Has the facility been unable to hire or retain Direct Care Staff due to wages?
              </label>
              <v-radio-group
                id="lossOfCareStaff"
                v-model="model.lossOfCareStaff"
                class="radio-label"
                :disabled="isReadOnly"
                :rules="rules.required"
                inline
              >
                <v-radio label="Yes" :value="1" />
                <v-radio label="No" :value="0" />
              </v-radio-group>

              <label for="lossOfCareStaff">
                Is this creating challenges in maintaining the staff-to-child ratios required under the facility
                licence?
              </label>
              <v-radio-group
                id="healthAndSafetyConcerns"
                v-model="model.healthAndSafetyConcerns"
                class="radio-label"
                :disabled="isReadOnly"
                :rules="rules.required"
                inline
              >
                <v-radio label="Yes" :value="1" />
                <v-radio label="No" :value="0" />
              </v-radio-group>
            </template>
          </div>

          <template v-if="model.feeIncreaseDueToWage === 1">
            <div>
              <p class="text-h5 text-primary my-4">Direct Care Staff Wage Increases</p>
              <AppAlertBanner type="info" class="my-4">
                <strong>
                  Note: If two or more staff have the same information for every column, they can be included in one
                  row.
                </strong>
              </AppAlertBanner>

              <div>
                <v-row class="hidden-lg-and-down">
                  <v-col cols="1" class="close-column" />
                  <v-col cols="12" xl="2">
                    <h3 class="text-center">Number of staff receiving wage increase</h3>
                  </v-col>
                  <v-col cols="12" xl="2">
                    <h3 class="text-center">Direct Care Staff role</h3>
                    <br />
                    <p class="text-center font-small">(e.g. Responsible Adult, ECE, ECEA, etc)</p>
                  </v-col>
                  <v-col cols="12" xl="2">
                    <h3 class="text-center">Wage before increase</h3>
                    <br />
                    <p class="text-center font-small">(not including ECE-WE)</p>
                  </v-col>
                  <v-col cols="12" xl="2">
                    <h3 class="text-center">Wage after increase</h3>
                    <br />
                    <p class="text-center font-small">(not including ECE-WE)</p>
                  </v-col>
                  <v-col cols="12" xl="2">
                    <h3 class="text-center">Average hours per week at this facility</h3>
                  </v-col>
                  <v-col cols="12" xl>
                    <h3 class="text-center">Date</h3>
                  </v-col>
                </v-row>

                <v-row v-for="(obj, index) in model.wageList" :key="obj.id" class="mt-md-10">
                  <v-col cols="1" class="close-column">
                    <v-icon
                      :disabled="isReadOnly"
                      size="large"
                      color="#003366"
                      class="mt-xl-4"
                      @click="removeObjFromList(index, model.wageList)"
                    >
                      mdi-close
                    </v-icon>
                  </v-col>
                  <v-col cols="12" xl="2">
                    <v-text-field
                      v-model.number="obj.staffNumber"
                      :disabled="isReadOnly"
                      type="number"
                      label="Number of Staff Receiving Wage increase"
                      variant="outlined"
                      clearable
                      :rules="rules.required"
                      @wheel="$event.target.blur()"
                      @update:model-value="convertBlankNumberToNull(obj, 'staffNumber')"
                    />
                  </v-col>
                  <v-col cols="12" xl="2">
                    <v-text-field
                      v-model="obj.staffRole"
                      :disabled="isReadOnly"
                      label="Direct Care Staff Role "
                      variant="outlined"
                      clearable
                      :rules="rules.required"
                    />
                  </v-col>
                  <v-col cols="12" xl="2">
                    <v-text-field
                      v-model.number="obj.wageBeforeIncrease"
                      :disabled="isReadOnly"
                      prefix="$"
                      type="number"
                      label="Wage before increase"
                      variant="outlined"
                      clearable
                      :rules="rules.required"
                      @wheel="$event.target.blur()"
                      @update:model-value="convertBlankNumberToNull(obj, 'wageBeforeIncrease')"
                    />
                  </v-col>
                  <v-col cols="12" xl="2">
                    <v-text-field
                      v-model.number="obj.wageAfterIncrease"
                      :disabled="isReadOnly"
                      prefix="$"
                      type="number"
                      label="Wage after increase"
                      variant="outlined"
                      clearable
                      :rules="rules.required"
                      @wheel="$event.target.blur()"
                      @update:model-value="convertBlankNumberToNull(obj, 'wageAfterIncrease')"
                    />
                  </v-col>
                  <v-col cols="12" xl="2">
                    <v-text-field
                      v-model.number="obj.averageHours"
                      :disabled="isReadOnly"
                      type="number"
                      variant="outlined"
                      :rules="[...rules.required, rules.min(0), rules.max(168)]"
                      label="Average hours per week at this facility"
                      @wheel="$event.target.blur()"
                      @update:model-value="convertBlankNumberToNull(obj, 'averageHours')"
                    />
                  </v-col>
                  <v-col cols="12" xl>
                    <AppDateInput
                      v-model="obj.wageDate"
                      :rules="rules.required"
                      :disabled="isReadOnly"
                      :hide-details="isReadOnly"
                      label="Date"
                      clearable
                    />
                  </v-col>
                </v-row>
                <!-- end v for-->

                <AppButton
                  id="add-wage-button"
                  :disabled="isReadOnly"
                  :primary="false"
                  size="medium"
                  @click="addObjToList(wageObj, model.wageList)"
                >
                  Add Wage
                </AppButton>
              </div>
            </div>

            <div class="mt-8">
              <p class="text-h5 text-primary">Please tell us more:</p>
              <div class="my-4">
                <label for="wage"> When did your facility's challenges with hiring and keeping staff begin? </label>
                <v-textarea
                  id="wage"
                  v-model="model.textbox1"
                  :disabled="isReadOnly"
                  :rules="rules.required"
                  placeholder="Describe here"
                  variant="outlined"
                  class="mb-2"
                />

                <label for="wage1"> How many Direct Care Staff have left your facility due to wages? </label>
                <v-textarea
                  id="wage1"
                  v-model="model.textbox2"
                  :disabled="isReadOnly"
                  :rules="rules.required"
                  placeholder="Describe here"
                  variant="outlined"
                  class="mb-2"
                />

                <label for="wage2"> What have you done to try to recruit staff? </label>
                <v-textarea
                  id="wage2"
                  v-model="model.textbox3"
                  :disabled="isReadOnly"
                  :rules="rules.required"
                  placeholder="Describe here"
                  variant="outlined"
                  class="mb-2"
                />

                <label for="wage3">Have you had to adjust your hours/days of operation? </label>
                <v-textarea
                  id="wage3"
                  v-model="model.textbox4"
                  :disabled="isReadOnly"
                  :rules="rules.required"
                  placeholder="Describe here"
                  variant="outlined"
                  class="mb-2"
                />

                <label for="wage4"> Is your facility unable to fill spaces due to insufficient staffing? </label>
                <v-textarea
                  id="wage4"
                  v-model="model.textbox5"
                  :disabled="isReadOnly"
                  :rules="rules.required"
                  placeholder="Describe here"
                  variant="outlined"
                  class="mb-2"
                />

                <label for="wage5">
                  Is there anything else you would like us to know about the wage increase(s)?
                </label>
                <v-textarea
                  id="wage5"
                  v-model="model.textbox6"
                  :disabled="isReadOnly"
                  :rules="rules.required"
                  placeholder="Describe here"
                  variant="outlined"
                />
              </div>

              <RFIDocumentUpload
                :current-facility="currentFacility"
                :r-f-i-type="DOCUMENT_TYPES.RFI_DCSWI"
                :r-f-i-documents="rfiDocuments[DOCUMENT_TYPES.RFI_DCSWI]"
                :disabled="processing"
                @add-r-f-i-row="addRFIDocumentRow"
                @delete-r-f-i-document="deleteRFIDocument"
                @update-r-f-i-document="updateRFIDocument"
              />
            </div>
          </template>
        </div>
      </v-card>

      <!--End page two Wage Increase-->

      <v-card elevation="6" class="my-10 rounded-lg">
        <p v-if="showApplicationTemplateV1" class="px-6 py-3 card-title font-weight-bold">
          Priority Service Expansion: Increase in Hours of Operation
        </p>
        <p v-else class="px-6 py-3 card-title font-weight-bold">Priority Service Expansion: Increase in Hours</p>
        <div class="px-8 py-4">
          <div>
            <label for="feeIncreaseExtendedHours">
              Is your fee increase due to expenses related to expanding or extending the hours of child care service
              available for all enrolled children?
            </label>
            <v-radio-group
              id="feeIncreaseExtendedHours"
              v-model="model.feeIncreaseExtendedHours"
              class="radio-label"
              :disabled="isReadOnly"
              :rules="rules.required"
              inline
            >
              <v-radio
                label="Yes"
                :value="1"
                @click="addObjToList(expansionObj, model.expansionList, model.expansionList.length > 0)"
              />
              <v-radio label="No" :value="0" />
            </v-radio-group>
          </div>

          <template v-if="model.feeIncreaseExtendedHours === 1">
            <div class="mb-4">
              <p class="text-h5 text-primary">Service Expansion Details</p>

              <div>
                <v-row class="hidden-md-and-down">
                  <v-col cols="1" class="close-column" />
                  <v-col cols="12" lg="2">
                    <h3>Facility's previous hours of operation</h3>
                    <br />
                    <p>(e.g. 9:00 am - 4:00 pm)</p>
                  </v-col>
                  <v-col cols="12" lg="2">
                    <h3>Facility's new hours of operation</h3>
                    <br />
                    <p>(e.g. 6:00 am - 5:00 pm)</p>
                  </v-col>
                  <v-col cols="12" lg="3">
                    <h3 class="text-center">Date of Change</h3>
                  </v-col>
                  <v-col cols="12" lg="2">
                    <h3 class="text-center">Amount of Expense</h3>
                  </v-col>
                  <v-col cols="12" lg>
                    <h3 class="text-center">Payment frequency</h3>
                  </v-col>
                </v-row>

                <v-row v-for="(obj, index) in model.expansionList" :key="obj.id">
                  <v-col cols="1" class="close-column">
                    <v-icon
                      :disabled="isReadOnly"
                      size="large"
                      color="#003366"
                      class="mt-6"
                      @click="removeObjFromList(index, model.expansionList)"
                    >
                      mdi-close
                    </v-icon>
                  </v-col>
                  <v-col cols="12" lg="2">
                    <AppTimeInput
                      v-model="obj.timefrom"
                      :disabled="isReadOnly"
                      :rules="rules.required"
                      full-width
                      max-width="200px"
                      label="From"
                      class="pb-1"
                    />
                    <!-- we need logic to prevent choosing a time before -->
                    <AppTimeInput
                      v-model="obj.timeto"
                      :disabled="isReadOnly"
                      :rules="rules.required"
                      full-width
                      max-width="200px"
                      label="To"
                    />
                  </v-col>
                  <v-col cols="12" lg="2">
                    <AppTimeInput
                      v-model="obj.newtimefrom"
                      :disabled="isReadOnly"
                      :rules="rules.required"
                      full-width
                      max-width="200px"
                      label="From"
                      class="pb-1"
                    />
                    <AppTimeInput
                      v-model="obj.newtimeto"
                      :disabled="isReadOnly"
                      :rules="rules.required"
                      full-width
                      max-width="200px"
                      label="To"
                    />
                  </v-col>
                  <v-col cols="12" lg="3">
                    <AppDateInput
                      v-model="obj.date"
                      :disabled="isReadOnly"
                      :hide-details="isReadOnly"
                      label="Date"
                      :rules="rules.required"
                      clearable
                    />
                  </v-col>
                  <v-col cols="12" lg="2">
                    <v-text-field
                      v-model.number="obj.expense"
                      :disabled="isReadOnly"
                      type="number"
                      variant="outlined"
                      :rules="rules.required"
                      label="Expense"
                      prefix="$"
                      @wheel="$event.target.blur()"
                      @update:model-value="convertBlankNumberToNull(obj, 'expense')"
                    />
                  </v-col>
                  <v-col cols="12" lg>
                    <v-select
                      v-model="obj.frequency"
                      :disabled="isReadOnly"
                      :items="FREQUENCIES"
                      label="Payment Frequency"
                      variant="outlined"
                      :rules="rules.required"
                    />
                  </v-col>
                </v-row>
                <!-- end v for-->

                <AppButton
                  id="add-expansion-details-button"
                  :disabled="isReadOnly"
                  :primary="false"
                  size="medium"
                  @click="addObjToList(expansionObj, model.expansionList)"
                >
                  Add Expansion Details
                </AppButton>

                <div class="mt-8">
                  <label for="serviceExpense"> Describe each of your expenses above. (e.g. Wages, Utilities) </label>
                  <v-textarea
                    id="serviceExpense"
                    v-model="model.serviceExpansionDetailsNote"
                    :disabled="isReadOnly"
                    :rules="rules.required"
                    variant="outlined"
                    placeholder="Describe here"
                    class="mb-2"
                  />

                  <label for="serviceExpense1">
                    Is there anything else about your change in hours of operation you would like us to know?
                  </label>
                  <v-textarea
                    id="serviceExpense1"
                    v-model="model.notes2"
                    :disabled="isReadOnly"
                    :rules="rules.required"
                    variant="outlined"
                    placeholder="Describe here"
                  />
                </div>
              </div>
            </div>
            <RFIDocumentUpload
              :current-facility="currentFacility"
              :r-f-i-type="DOCUMENT_TYPES.RFI_PSE"
              :r-f-i-documents="rfiDocuments[DOCUMENT_TYPES.RFI_PSE]"
              :disabled="processing"
              @delete-r-f-i-document="deleteRFIDocument"
              @add-r-f-i-row="addRFIDocumentRow"
              @update-r-f-i-document="updateRFIDocument"
            />
          </template>
        </div>
      </v-card>

      <!-- End page 3 Service Expansion Hours-->

      <v-card elevation="6" class="my-10 rounded-lg">
        <p class="px-6 py-3 card-title font-weight-bold">
          Priority Service Expansion: Increasing Connection to Indigenous Community, Culture, and/or Language
        </p>
        <div class="px-8 py-4">
          <div>
            <label v-if="showApplicationTemplateV1" for="IndigenousConnection">
              Is your fee increase due to an increased connection to Indigenous community, culture, or language for all
              enrolled children in a Facility owned, managed, or governed by at least 51% Indigenous peoples?
            </label>
            <label v-else for="IndigenousConnection">
              Is your fee increase due to increasing opportunities for all enrolled children in a facility majority
              owned, managed or governed by First Nations, Métis, Inuit or Indigenous organizations to connect with
              Indigenous languages, cultures, and communities?
            </label>
            <v-radio-group
              id="IndigenousConnection"
              v-model="model.IndigenousConnection"
              class="radio-label"
              :disabled="isReadOnly"
              :rules="rules.required"
              inline
            >
              <v-radio
                label="Yes"
                :value="1"
                @click="
                  addObjToList(
                    indigenousExpenseObj,
                    model.indigenousExpenseList,
                    model.indigenousExpenseList.length > 0,
                  )
                "
              />
              <v-radio label="No" :value="0" />
            </v-radio-group>
            <p>
              As outlined in the
              <a :href="fundingUrl" target="_blank"> Funding Guidelines</a>, this may include:
            </p>

            <ul v-if="showApplicationTemplateV1" class="ml-10">
              <li>
                Participation of an Elder, culture/language teacher, and/or family members in the child care program;
              </li>
              <li>Children's participation in community, language, and/or cultural events or activities; or</li>
              <li>Language or culture resources for use in the child care program.</li>
            </ul>
            <ul v-else class="ml-10">
              <li>
                participation of an Elder, culture/language teacher, and/or family members in the child care program;
              </li>
              <li>children's participation in community, language or culture events; or</li>
              <li>language or culture resources for use in the child care program.</li>
            </ul>
          </div>

          <template v-if="model.IndigenousConnection === 1">
            <div class="my-4">
              <p class="text-h5 text-primary mt-8">Expense Information</p>
              <div>
                <v-row class="hidden-sm-and-down">
                  <v-col cols="1" class="close-column" />
                  <v-col cols="12" md="3">
                    <h3 class="text-center">Expense Description</h3>
                  </v-col>
                  <v-col cols="12" md="3">
                    <h3 class="text-center">Date of expense</h3>
                  </v-col>
                  <v-col cols="12" md="3">
                    <h3 class="text-center">Payment frequency details</h3>
                  </v-col>
                  <v-col cols="12" md>
                    <h3 class="text-center">Expense amount</h3>
                  </v-col>
                </v-row>
                <v-row v-for="(indigExpense, index) in model.indigenousExpenseList" :key="indigExpense.id">
                  <v-col cols="1" class="close-column">
                    <v-icon
                      :disabled="isReadOnly"
                      size="large"
                      color="#003366"
                      class="mt-md-4"
                      @click="removeObjFromList(index, model.indigenousExpenseList)"
                    >
                      mdi-close
                    </v-icon>
                  </v-col>
                  <v-col cols="12" md="3">
                    <v-text-field
                      v-model="indigExpense.description"
                      :disabled="isReadOnly"
                      label="Description"
                      variant="outlined"
                      clearable
                      :rules="rules.required"
                    />
                  </v-col>
                  <v-col cols="12" md="3">
                    <AppDateInput
                      v-model="indigExpense.date"
                      :rules="rules.required"
                      :disabled="isReadOnly"
                      :hide-details="isReadOnly"
                      label="Date"
                      clearable
                    />
                  </v-col>
                  <v-col cols="12" md="3">
                    <v-select
                      v-model="indigExpense.frequency"
                      :disabled="isReadOnly"
                      :items="FREQUENCIES"
                      label="Expense Frequency"
                      variant="outlined"
                      :rules="rules.required"
                    />
                  </v-col>
                  <v-col cols="12" md>
                    <v-text-field
                      v-model.number="indigExpense.expense"
                      :disabled="isReadOnly"
                      type="number"
                      variant="outlined"
                      :rules="rules.required"
                      prefix="$"
                      @wheel="$event.target.blur()"
                      @update:model-value="convertBlankNumberToNull(indigExpense, 'expense')"
                    />
                  </v-col>
                </v-row>
                <!-- end v for-->

                <AppButton
                  id="indigenous-add-expense-button"
                  :disabled="isReadOnly"
                  :primary="false"
                  size="medium"
                  @click="addObjToList(indigenousExpenseObj, model.indigenousExpenseList)"
                >
                  Add Expense
                </AppButton>

                <div class="mt-8">
                  <label for="expense1">Is there anything else about your expenses you would like us to know?</label>
                  <v-textarea
                    id="expense1"
                    v-model="model.iCEIDetailsNote"
                    :disabled="isReadOnly"
                    :rules="rules.required"
                    variant="outlined"
                    placeholder="Describe here"
                  />
                </div>
              </div>
            </div>
            <RFIDocumentUpload
              :current-facility="currentFacility"
              :r-f-i-type="DOCUMENT_TYPES.RFI_PSEIC"
              :r-f-i-documents="rfiDocuments[DOCUMENT_TYPES.RFI_PSEIC]"
              :disabled="processing"
              @delete-r-f-i-document="deleteRFIDocument"
              @add-r-f-i-row="addRFIDocumentRow"
              @update-r-f-i-document="updateRFIDocument"
            />
          </template>
          <!--end show if yes / yes selected-->
        </div>
      </v-card>

      <!-- End Page 4 Indigenous Service Expansion-->

      <v-card v-if="isApplicationTemplateV4OrHigher" elevation="6" class="my-10 rounded-lg">
        <p class="px-6 py-3 card-title font-weight-bold">Priority Service Expansion: Inclusion</p>
        <div class="px-8 py-4">
          <div>
            <label for="inclusionEligibleExpenseAndPolicy">Does your facility have:</label>
            <ul class="ml-10">
              <li>
                an expense that meets an immediate inclusion need and is not covered by other funding sources; and
              </li>
              <li>
                a documented inclusion policy aligned with the principles outlined in BC's Inclusive Child Care
                Strategy?
              </li>
            </ul>
            <v-radio-group
              id="inclusionEligibleExpenseAndPolicy"
              v-model="model.inclusionEligibleExpenseAndPolicy"
              class="radio-label"
              :disabled="isReadOnly"
              :rules="rules.required"
              inline
            >
              <v-radio
                label="Yes"
                :value="1"
                @click="
                  addObjToList(inclusionExpenseObj, model.inclusionExpenseList, model.inclusionExpenseList.length > 0)
                "
              />
              <v-radio label="No" :value="0" />
            </v-radio-group>
          </div>

          <template v-if="model.inclusionEligibleExpenseAndPolicy === 1">
            <div class="mb-4">
              <label for="inclusionBusinessCase">
                Describe the expense and how it meets the immediate inclusion need, confirm it is not covered by other
                funding sources, and submit evidence of the expense (e.g., receipts, quotes, or financial statements of
                staffing costs incurred) and a copy of your inclusion policy. Please tell us anything else you would
                like us to know about how your facility's business case provides an inclusive and supportive
                environment.
              </label>
              <v-textarea
                id="inclusionBusinessCase"
                v-model="model.inclusionBusinessCase"
                :disabled="isReadOnly"
                :rules="rules.required"
                variant="outlined"
                placeholder="Describe here"
              />
            </div>

            <div class="mb-4">
              <label for="inclusionParentFeeScope">
                Will your proposed Parent Fees be charged for all children occupying Enrolled Spaces and Drop-In Spaces,
                or only for those with support needs?
              </label>
              <v-radio-group
                id="inclusionParentFeeScope"
                v-model="model.inclusionParentFeeScope"
                class="radio-label"
                :disabled="isReadOnly"
                :rules="rules.required"
                inline
              >
                <v-radio
                  v-for="scope in RFI_PSE_INCLUSION_PARENT_FEE_SCOPES"
                  :key="scope.value"
                  :label="scope.label"
                  :value="scope.value"
                />
              </v-radio-group>
            </div>

            <div class="mb-4">
              <label for="inclusionStaffExpenses">
                Do you have expenses related to wages, recruitment and retention of staff who support all enrolled
                children (e.g., those who do not provide dedicated 1-1 support)?
              </label>
              <v-radio-group
                id="inclusionStaffExpenses"
                v-model="model.inclusionStaffExpenses"
                class="radio-label"
                :disabled="isReadOnly"
                :rules="rules.required"
                inline
              >
                <v-radio label="Yes" :value="1" />
                <v-radio label="No" :value="0" />
              </v-radio-group>

              <template v-if="model.inclusionStaffExpenses === 1">
                <label for="inclusionStaffingExplanation">
                  If yes, explain your facility's wages and staffing model, and describe any specific skills or
                  qualifications your facility requires of staff and why these skills or qualifications are necessary to
                  provide an inclusive and supportive environment.
                </label>
                <v-textarea
                  id="inclusionStaffingExplanation"
                  v-model="model.inclusionStaffingExplanation"
                  :disabled="isReadOnly"
                  :rules="rules.required"
                  variant="outlined"
                  placeholder="Describe here"
                />
              </template>
            </div>

            <div class="my-4">
              <p class="text-h5 text-primary mt-8">Expense Information</p>
              <v-row class="hidden-sm-and-down">
                <v-col cols="1" class="close-column" />
                <v-col cols="12" md="3">
                  <h3 class="text-center">Expense Description</h3>
                </v-col>
                <v-col cols="12" md="3">
                  <h3 class="text-center">Date of expense</h3>
                </v-col>
                <v-col cols="12" md="3">
                  <h3 class="text-center">Payment frequency details</h3>
                </v-col>
                <v-col cols="12" md>
                  <h3 class="text-center">Expense amount</h3>
                </v-col>
              </v-row>
              <v-row v-for="(inclusionExpense, index) in model.inclusionExpenseList" :key="inclusionExpense.id">
                <v-col cols="1" class="close-column">
                  <v-icon
                    :disabled="isReadOnly"
                    size="large"
                    color="#003366"
                    class="mt-md-4"
                    @click="removeObjFromList(index, model.inclusionExpenseList)"
                  >
                    mdi-close
                  </v-icon>
                </v-col>
                <v-col cols="12" md="3">
                  <v-text-field
                    v-model="inclusionExpense.description"
                    :disabled="isReadOnly"
                    label="Description"
                    variant="outlined"
                    clearable
                    :rules="rules.required"
                  />
                </v-col>
                <v-col cols="12" md="3">
                  <AppDateInput
                    v-model="inclusionExpense.date"
                    :rules="rules.required"
                    :disabled="isReadOnly"
                    :hide-details="isReadOnly"
                    label="Date"
                    clearable
                  />
                </v-col>
                <v-col cols="12" md="3">
                  <v-select
                    v-model="inclusionExpense.frequency"
                    :disabled="isReadOnly"
                    :items="FREQUENCIES"
                    label="Expense Frequency"
                    variant="outlined"
                    :rules="rules.required"
                  />
                </v-col>
                <v-col cols="12" md>
                  <v-text-field
                    v-model.number="inclusionExpense.expense"
                    :disabled="isReadOnly"
                    type="number"
                    label="Expense Amount"
                    variant="outlined"
                    :rules="rules.required"
                    prefix="$"
                    @wheel="$event.target.blur()"
                    @update:model-value="convertBlankNumberToNull(inclusionExpense, 'expense')"
                  />
                </v-col>
              </v-row>

              <AppButton
                id="inclusion-add-expense-button"
                :disabled="isReadOnly"
                :primary="false"
                size="medium"
                @click="addObjToList(inclusionExpenseObj, model.inclusionExpenseList)"
              >
                Add Expense
              </AppButton>
            </div>
            <RFIDocumentUpload
              :current-facility="currentFacility"
              :r-f-i-type="DOCUMENT_TYPES.RFI_PSEINCL"
              :r-f-i-documents="rfiDocuments[DOCUMENT_TYPES.RFI_PSEINCL]"
              :disabled="processing"
              @delete-r-f-i-document="deleteRFIDocument"
              @add-r-f-i-row="addRFIDocumentRow"
              @update-r-f-i-document="updateRFIDocument"
            />
          </template>
        </div>
      </v-card>

      <!-- End PSE Inclusion-->

      <v-card elevation="6" class="my-10 rounded-lg">
        <p class="px-6 py-3 card-title font-weight-bold">Affordable Child Care for Underserved Populations</p>
        <div class="px-8 py-4">
          <div>
            <p>Fee increases may be considered under this exception if:</p>
            <ul v-if="showApplicationTemplateV1" class="ml-10">
              <li>
                The facility has historically provided care to underserved populations - including Indigenous or
                low-income families - at significantly below the regional median fees for their area or at no fee;
              </li>
              <li>The fee increase will contribute to the operational sustainability of the organization; and</li>
              <li>The fee increase will not greatly increase the out-of-pocket cost of care for families.</li>
            </ul>
            <ul v-else class="ml-10">
              <li>
                the facility has historically provided care to underserved populations (e.g. First Nations, Métis,
                Inuit, Indigenous or low-income families) at significantly below regional median fees or at no cost;
              </li>
              <li>the fee increase will help ensure operational sustainability; and</li>
              <li>the fee increase will not significantly raise out-of-pocket costs for families.</li>
            </ul>
          </div>
          <div class="mt-4">
            <label for="underservedPop">Does this Facility meet all the above criteria?</label>
            <v-radio-group
              id="underservedPop"
              v-model="model.underservedPop"
              class="radio-label"
              :disabled="isReadOnly"
              :rules="rules.required"
              inline
            >
              <v-radio label="Yes" :value="1" />
              <v-radio label="No" :value="0" />
            </v-radio-group>
          </div>

          <template v-if="model.underservedPop === 1">
            <div class="mb-4">
              <label v-if="showApplicationTemplateV1" for="underservedPop1">
                Please describe how the majority of children you provide care for represent an underserved population
                (e.g. Indigenous children, low-income families)
              </label>
              <label v-else for="underservedPop1">
                Please describe how the majority of children you provide care for represent an underserved population
                (e.g. First Nations, Métis, Inuit, Indigenous or low-income families)?
              </label>
              <v-textarea
                id="underservedPop1"
                v-model="model.underservedChildCareTypes"
                :disabled="isReadOnly"
                :rules="rules.required"
                variant="outlined"
                placeholder="Describe here"
                class="mb-2"
              />

              <label for="underservedPop2"
                >How will your fee increase contribute to the overall sustainability of the
                organization/facility?</label
              >
              <v-textarea
                id="underservedPop2"
                v-model="model.orgsustainability"
                :disabled="isReadOnly"
                :rules="rules.required"
                variant="outlined"
                placeholder="Describe here"
                class="mb-2"
              />

              <label for="underservedPop3"
                >Describe whether parents' out-of-pocket monthly cost for child care will be affected by this increase
                (after applying reductions from CCFRI and the Affordable Child Care Benefit, and any other applicable
                funding source). Will any families experience a cost increase, and if so, by how much?</label
              >
              <v-textarea
                id="underservedPop3"
                v-model="model.outOfPocketFees"
                :disabled="isReadOnly"
                :rules="rules.required"
                variant="outlined"
                placeholder="Describe here"
              />
            </div>
            <RFIDocumentUpload
              :current-facility="currentFacility"
              :r-f-i-type="DOCUMENT_TYPES.RFI_ACCUP"
              :r-f-i-documents="rfiDocuments[DOCUMENT_TYPES.RFI_ACCUP]"
              :disabled="processing"
              @add-r-f-i-row="addRFIDocumentRow"
              @delete-r-f-i-document="deleteRFIDocument"
              @update-r-f-i-document="updateRFIDocument"
            />
          </template>
        </div>
      </v-card>
    </v-container>
  </v-form>
  <NavButton
    :is-next-displayed="true"
    :is-save-displayed="true"
    :is-save-disabled="isReadOnly"
    :is-next-disabled="!isFormComplete"
    :is-processing="loading || processing"
    @previous="previous"
    @next="nextBtnClicked"
    @validate-form="validateForm()"
    @save="save(true)"
  />
</template>
<script>
import { isEqual, omit } from 'lodash';
import { mapActions, mapState } from 'pinia';
import { uuid } from 'vue-uuid';

import { useRfiAppStore } from '@/store/rfiApp.js';
import { useAppStore } from '@/store/app.js';
import { useApplicationStore } from '@/store/application.js';
import { useNavBarStore } from '@/store/navBar.js';
import { useReportChangesStore } from '@/store/reportChanges.js';
import { useSupportingDocumentUploadStore } from '@/store/supportingDocumentUpload.js';
import AppAlertBanner from '@/components/guiComponents/AppAlertBanner.vue';
import AppButton from '@/components/guiComponents/AppButton.vue';
import AppDateInput from '@/components/guiComponents/AppDateInput.vue';
import AppTimeInput from '@/components/guiComponents/AppTimeInput.vue';
import RFIDocumentUpload from '@/components/RFI/RFIDocumentUpload.vue';
import ApplicationPCFHeader from '@/components/util/ApplicationPCFHeader.vue';
import NavButton from '@/components/util/NavButton.vue';

import DocumentService from '@/services/documentService';

import alertMixin from '@/mixins/alertMixin.js';
import globalMixin from '@/mixins/globalMixin.js';
import { deepCloneObject } from '@/utils/common.js';
import { getFileNameWithMaxNameLength, readFile } from '@/utils/file.js';
import rules from '@/utils/rules.js';

import {
  CHANGE_TYPES,
  DOCUMENT_TYPES,
  PROGRAM_YEAR_LANGUAGE_TYPES,
  RFI_PSE_INCLUSION_PARENT_FEE_SCOPES,
} from '@/utils/constants.js';

const RFI_DOCUMENT_TYPES = [
  DOCUMENT_TYPES.RFI_EC,
  DOCUMENT_TYPES.RFI_DCSWI,
  DOCUMENT_TYPES.RFI_PSE,
  DOCUMENT_TYPES.RFI_PSEIC,
  DOCUMENT_TYPES.RFI_PSEINCL,
  DOCUMENT_TYPES.RFI_ACCUP,
];
const MAX_CONCURRENT_DOCUMENT_REQUESTS = 3;

function createEmptyRfiDocuments() {
  return Object.fromEntries(RFI_DOCUMENT_TYPES.map((type) => [type, []]));
}

// Runs task for every item with at most `limit` tasks in flight. Results keep the order of items.
async function allSettledWithConcurrency(items, limit, task) {
  const results = new Array(items.length);
  let nextIndex = 0;
  const worker = async () => {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      try {
        results[index] = { status: 'fulfilled', value: await task(items[index]) };
      } catch (reason) {
        results[index] = { status: 'rejected', reason };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

let model = {
  expansionList: [],
  wageList: [],
  fundingList: [],
  expenseList: [],
  indigenousExpenseList: [],
  inclusionExpenseList: [],
};

export default {
  name: 'CcfriRequestMoreInfo',
  components: {
    AppAlertBanner,
    AppButton,
    AppDateInput,
    ApplicationPCFHeader,
    AppTimeInput,
    NavButton,
    RFIDocumentUpload,
  },
  mixins: [alertMixin, globalMixin],
  async beforeRouteLeave(_to, _from, next) {
    const rfiAppStore = useRfiAppStore();
    rfiAppStore.setRfiModel(this.model);
    await this.save(false);
    next();
  },
  // Switching facility reuses this component, so save here as beforeRouteLeave does.
  // this.$route still points to the current facility until next() is called.
  async beforeRouteUpdate(_to, _from, next) {
    const rfiAppStore = useRfiAppStore();
    rfiAppStore.setRfiModel(this.model);
    await this.save(false);
    next();
  },
  data() {
    return {
      loading: false,
      isValidForm: false,
      expenseObj: {
        description: '',
        date: undefined,
        expense: null,
        frequency: '',
      },
      indigenousExpenseObj: {
        description: '',
        date: undefined,
        expense: 0,
        frequency: '',
      },
      inclusionExpenseObj: {
        description: '',
        date: undefined,
        expense: 0,
        frequency: '',
      },
      fundingObj: {
        fundingProgram: '',
        date: undefined,
        status: '',
        amount: 0,
        expenses: 0,
      },
      wageObj: {
        staffRole: '',
        staffNumber: 0,
        wageBeforeIncrease: 0,
        wageAfterIncrease: 0,
        averageHours: 0,
        wageDate: undefined,
      },
      expansionObj: {
        timeto: null,
        timefrom: null,
        menufrom: false,
        menuto: false,
        newtimeto: null,
        newtimefrom: null,
        newmenufrom: false,
        newmenuto: false,
        description: '',
        date: undefined,
        expense: 0,
        frequency: '',
      },
      model,
      processing: false,
      savePromise: null,
      rfiDocuments: createEmptyRfiDocuments(),
      documentsToDelete: [],
    };
  },

  computed: {
    ...mapState(useAppStore, ['getFundingUrl', 'getLanguageYearLabel', 'programYearList']),
    ...mapState(useApplicationStore, [
      'applicationStatus',
      'applicationId',
      'isApplicationProcessing',
      'formattedProgramYear',
      'programYearId',
      'showApplicationTemplateV1',
      'isApplicationTemplateV4OrHigher',
    ]),
    ...mapState(useNavBarStore, [
      'nextPath',
      'previousPath',
      'getNavByCCFRIId',
      'isChangeRequest',
      'changeRequestId',
      'changeType',
      'navBarList',
    ]),
    ...mapState(useReportChangesStore, ['changeRequestStatus']),
    ...mapState(useRfiAppStore, ['rfiModel', 'loadedModel']),
    ...mapState(useSupportingDocumentUploadStore, ['uploadedDocuments']),
    currentFacility() {
      return this.navBarList.find((el) => el.ccfriApplicationId === this.$route.params.urlGuid);
    },
    fundingUrl() {
      return this.getFundingUrl(this.programYearId);
    },
    languageYearLabel() {
      return this.getLanguageYearLabel;
    },
    fundingProgramLabel() {
      return this.isApplicationTemplateV4OrHigher ? 'Funding Program or Insurer' : 'Funding Program';
    },
    isReadOnly() {
      //if submitted, lock er up. If unlock CCFRI - unlock
      if (this.currentFacility?.unlockRfi) {
        return false;
      } else if (this.isChangeRequest) {
        if (!this.changeRequestStatus || this.currentFacility.unlockRfi) {
          return false;
        } else if (this.changeRequestStatus !== 'INCOMPLETE') {
          return true;
        }
      } else if (this.applicationStatus === 'SUBMITTED') {
        return true;
      }
      return false;
    },
    isFormComplete() {
      let done = true;
      if (
        this.model.exceptionalCircumstances === 1 &&
        this.model.circumstanceOccurWithin6Month === 1 &&
        this.model.expenseList.length === 0
      ) {
        done = false;
      }
      if (
        this.model.q3 === 1 &&
        this.model.exceptionalCircumstances === 1 &&
        this.model.circumstanceOccurWithin6Month === 1 &&
        this.model.fundingList.length === 0
      ) {
        done = false;
      }
      if (this.model.feeIncreaseDueToWage === 1 && this.model.wageList.length === 0) {
        done = false;
      }
      if (this.model.feeIncreaseExtendedHours === 1 && this.model.expansionList.length === 0) {
        done = false;
      }
      if (this.model.IndigenousConnection === 1 && this.model.indigenousExpenseList.length === 0) {
        done = false;
      }
      if (
        this.isApplicationTemplateV4OrHigher &&
        this.model.inclusionEligibleExpenseAndPolicy === 1 &&
        !this.model.inclusionExpenseList?.length
      ) {
        done = false;
      }
      return this.isValidForm && done; //false makes button clickable, true disables button
    },
  },
  watch: {
    '$route.params.urlGuid': {
      async handler() {
        try {
          this.loading = true;
          window.scrollTo(0, 0);
          let ccfriId = this.$route.params.urlGuid;
          await this.loadRfi(ccfriId);
          this.documentsToDelete = [];
          await this.refreshSupportingDocuments();
          this.model = deepCloneObject(this.rfiModel);
          if (!this.model.inclusionExpenseList) {
            this.model.inclusionExpenseList = [];
          }
          this.$refs.form?.resetValidation();
        } catch (error) {
          console.log(error);
          this.setFailureAlert('An error occurred while retrieving data.');
        } finally {
          this.loading = false;
        }
      },
      immediate: true,
      deep: true,
    },
  },
  created() {
    this.rules = rules;
    this.DOCUMENT_TYPES = DOCUMENT_TYPES;
    this.PROGRAM_YEAR_LANGUAGE_TYPES = PROGRAM_YEAR_LANGUAGE_TYPES;
    this.FREQUENCIES = ['One-time', 'Daily', 'Weekly', 'Monthly'];
    this.RFI_PSE_INCLUSION_PARENT_FEE_SCOPES = RFI_PSE_INCLUSION_PARENT_FEE_SCOPES;
  },
  methods: {
    ...mapActions(useRfiAppStore, ['loadRfi', 'saveRfi', 'setRfiModel']),
    ...mapActions(useNavBarStore, ['setNavBarRFIComplete']),
    ...mapActions(useSupportingDocumentUploadStore, ['saveUploadedDocuments', 'getDocuments']),
    nextBtnClicked() {
      this.$router.push(this.nextPath);
    },
    validateForm() {
      this.$refs.form?.validate();
    },
    previous() {
      this.$router.push(this.previousPath);
    },
    async save(showNotification) {
      if (this.savePromise) {
        await this.savePromise;
      }
      // Another caller waiting on the same save may already have started the follow-up save.
      if (this.savePromise) {
        return this.savePromise;
      }
      const savePromise = this.saveRfiAndDocuments(showNotification);
      this.savePromise = savePromise;
      try {
        await savePromise;
      } finally {
        if (this.savePromise === savePromise) {
          this.savePromise = null;
          this.processing = false;
        }
      }
    },
    async saveRfiAndDocuments(showNotification) {
      this.processing = true;

      this.removeBlankRfiRows();

      this.setRfiModel({ ...this.model });
      let ccfriId = this.$route.params.urlGuid;
      this.setNavBarRFIComplete({ ccfriId: ccfriId, complete: this.isFormComplete });
      try {
        let friApplicationGuid = await this.saveRfi({ ccfriId: ccfriId, isRfiComplete: this.isFormComplete });
        if (friApplicationGuid) {
          this.model.rfiId = friApplicationGuid;
        }
      } catch {
        this.setFailureAlert('An error occurred while saving. Please try again later.');
        return;
      }

      let documentResult = { failedFileNames: [], failedDeleteCount: 0, virusMessage: null, refreshFailed: false };
      if (!this.isReadOnly) {
        documentResult = await this.processRFISupportingDocuments();
      }

      const hasDocumentFailures =
        documentResult.failedFileNames.length > 0 ||
        documentResult.failedDeleteCount > 0 ||
        documentResult.refreshFailed;
      if (hasDocumentFailures) {
        this.setWarningAlert(this.buildDocumentWarningMessage(documentResult));
      } else if (showNotification) {
        this.setSuccessAlert('Success! Request for Information has been saved.');
      }
    },
    //checks if blank by comparing a default row for the list
    //don't save blank rows
    removeBlankRows(list, blankRow, normalize = (row) => row) {
      for (let i = list.length - 1; i >= 0; i--) {
        if (isEqual(normalize(list[i]), blankRow)) {
          list.splice(i, 1);
        }
      }
    },
    removeBlankRfiRows() {
      this.removeBlankRows(this.model.expenseList, this.expenseObj);
      this.removeBlankRows(this.model.expansionList, this.expansionObj);
      this.removeBlankRows(this.model.fundingList, this.fundingObj);
      this.removeBlankRows(this.model.wageList, this.wageObj);
      this.removeBlankRows(this.model.indigenousExpenseList, this.indigenousExpenseObj);
      this.removeBlankRows(this.model.inclusionExpenseList, this.inclusionExpenseObj, (row) => omit(row, 'id'));
    },
    addObjToList(obj, list, arrayHasItems = false) {
      //when opening table for the first time, add a row so it always populates with one.
      //check below so if user hits the radio button multiple times, it won't keep adding rows
      if (arrayHasItems) {
        return;
      }
      const newObj = { ...obj, id: uuid.v1() };
      list.push(newObj);
    },
    removeObjFromList(index, list) {
      if (index === -1) {
        return;
      }
      list.splice(index, 1);
    },
    async refreshSupportingDocuments(pendingRows = []) {
      await this.getDocuments(this.applicationId);
      this.loadDocsForRFIType(this.currentFacility?.facilityId, pendingRows);
    },
    loadDocsForRFIType(facilityId, pendingRows = []) {
      const rfiDocuments = createEmptyRfiDocuments();
      const queuedForDelete = new Set(this.documentsToDelete);
      this.uploadedDocuments
        ?.filter(
          (document) =>
            document.ccof_facility === facilityId &&
            rfiDocuments[document.documentType] &&
            !queuedForDelete.has(document.annotationid),
        )
        ?.forEach((document) => {
          rfiDocuments[document.documentType].push({ ...document, id: document.annotationid });
        });
      pendingRows.forEach((row) => rfiDocuments[row.documentType]?.unshift(row));
      this.rfiDocuments = rfiDocuments;
    },
    addRFIDocumentRow(row) {
      this.rfiDocuments[row.documentType]?.unshift(row);
    },
    updateRFIDocument({ id, documentType, ...changes }) {
      const row = this.rfiDocuments[documentType]?.find((document) => document.id === id);
      if (row) {
        Object.assign(row, changes);
      }
    },
    deleteRFIDocument(item) {
      const documents = this.rfiDocuments[item.documentType];
      const index = documents?.findIndex((document) => document.id === item.id) ?? -1;
      if (index > -1) {
        documents.splice(index, 1);
      }
      if (item.annotationid && !this.documentsToDelete.includes(item.annotationid)) {
        this.documentsToDelete.push(item.annotationid);
      }
    },
    getUnsavedRFIDocuments() {
      return Object.values(this.rfiDocuments)
        .flat()
        .filter((document) => !document.annotationid && !document.uploaded);
    },
    getNewRFIDocuments() {
      return this.getUnsavedRFIDocuments().filter((document) => document.file);
    },
    async processRFISupportingDocuments() {
      const result = { failedFileNames: [], failedDeleteCount: 0, virusMessage: null, refreshFailed: false };

      const deleteResults = await allSettledWithConcurrency(
        [...this.documentsToDelete],
        MAX_CONCURRENT_DOCUMENT_REQUESTS,
        (annotationId) => DocumentService.deleteDocuments([annotationId]).then(() => annotationId),
      );
      const deletedIds = new Set(deleteResults.filter((r) => r.status === 'fulfilled').map((r) => r.value));
      this.documentsToDelete = this.documentsToDelete.filter((annotationId) => !deletedIds.has(annotationId));
      result.failedDeleteCount = this.documentsToDelete.length;

      // Rows without a file are optional and simply dropped. Invalid files are never sent.
      const snapshotIds = new Set(this.getUnsavedRFIDocuments().map((document) => document.id));
      const newDocuments = this.getNewRFIDocuments();
      const invalidDocuments = newDocuments.filter((document) => !document.isValidFile);
      const validDocuments = newDocuments.filter((document) => document.isValidFile);

      const uploadContext = {
        applicationId: this.applicationId,
        facilityId: this.currentFacility?.facilityId,
        isMtfi: this.changeType === CHANGE_TYPES.MTFI,
      };
      const uploadResults = await allSettledWithConcurrency(
        validDocuments,
        MAX_CONCURRENT_DOCUMENT_REQUESTS,
        (document) => this.uploadRFIDocument(document, uploadContext),
      );
      const uploadedDocuments = validDocuments.filter(
        (_document, index) => uploadResults[index].status === 'fulfilled',
      );
      const failedUploads = validDocuments.filter((_document, index) => uploadResults[index].status === 'rejected');
      uploadResults
        .filter((r) => r.status === 'rejected')
        .forEach(({ reason }) => {
          if (reason?.response?.status === 422 || reason?.response?.data?.status === 422) {
            result.virusMessage = reason.response.data?.message || result.virusMessage;
          }
        });
      result.failedFileNames = [...invalidDocuments, ...failedUploads]
        .map((document) => document.file?.name)
        .filter(Boolean);

      // Keep failed/invalid rows and any row added while this save was running.
      const uploadedIds = new Set(uploadedDocuments.map((document) => document.id));
      const pendingRows = this.getUnsavedRFIDocuments().filter(
        (document) => !uploadedIds.has(document.id) && (document.file || !snapshotIds.has(document.id)),
      );

      try {
        await this.refreshSupportingDocuments(pendingRows);
      } catch (error) {
        console.error(error);
        // Uploaded files are in CMS already: mark them so they are not uploaded again.
        uploadedDocuments.forEach((document) => {
          document.uploaded = true;
        });
        result.refreshFailed = true;
      }
      return result;
    },
    async uploadRFIDocument(document, { applicationId, facilityId, isMtfi }) {
      const convertedFile = await readFile(document.file);
      const filename = isMtfi ? getFileNameWithMaxNameLength(`MTFI_${document.file.name}`) : convertedFile.filename;
      const payload = {
        ccof_applicationid: applicationId,
        ccof_facility: facilityId,
        subject: document.documentType,
        filename,
        filesize: convertedFile.filesize,
        documentbody: convertedFile.documentbody,
        notetext: document.description,
      };
      await this.saveUploadedDocuments([payload]);
    },
    buildDocumentWarningMessage({ failedFileNames, failedDeleteCount, virusMessage, refreshFailed }) {
      const problems = [];
      if (failedFileNames.length > 0) {
        problems.push(`the following documents could not be saved: ${failedFileNames.join(', ')}`);
      }
      if (failedDeleteCount > 0) {
        problems.push(`${failedDeleteCount} document(s) could not be deleted`);
      }
      if (refreshFailed) {
        problems.push('the document list could not be refreshed');
      }
      const action = refreshFailed ? 'Please reload the page.' : 'Please try again.';
      const message = `Request for Information has been saved, but ${problems.join('; ')}. ${action}`;
      return virusMessage ? `${virusMessage} ${message}` : message;
    },
  },
};
</script>

<style scoped>
.radio-label :deep(.v-label) {
  font-size: 18px;
  color: black;
}

.close-column {
  max-width: 50px;
}
</style>
