"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type RefObject,
  type DragEvent,
} from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  Check,
  FileText,
  LockKeyhole,
  ShieldAlert,
  Upload,
  Archive,
} from "lucide-react";
import {
  archiveLegalSource,
  createLocalDocumentDraft,
  filterDocumentsForPreviewUser,
  getDocumentsSnapshot,
  parseDocumentsSnapshot,
  publishLegalSource,
  reviseRejectedSourceMetadata,
  reviewDocument,
  subscribeToDocuments,
  submitDocumentForReview,
} from "@/services/mock/document-service";
import {
  getPreviewRoleSnapshot,
  parsePreviewRole,
  subscribeToPreviewRole,
} from "@/services/mock/role-service";
import { suggestMetadataFromFileName } from "@/services/adapters/document-extraction";
import { validateUploadFile } from "@/services/validation/document-validation";
import {
  getBusinessProfileSnapshot,
  parseBusinessProfileSnapshot,
  subscribeToBusinessProfile,
} from "@/services/mock/profile-service";
import { getChecklistRequirements } from "@/services/mock/requirement-service";
import type { ChecklistRequirement } from "@/types/requirements";
import {
  emptyDocumentMetadata,
  type DocumentMetadata,
  type DocumentRecord,
  type DocumentStatus,
} from "@/types/documents";
import type { MetadataSuggestion } from "@/services/adapters/document-extraction";
import { getPreviewUser } from "@/types/auth";

const categoryOptions = [
  ["ACT", "Act"],
  ["REGULATION", "Regulation"],
  ["CIRCULAR", "Circular"],
  ["GUIDELINE", "Guideline"],
  ["LEGAL_NOTICE", "Legal notice"],
  ["OTHER", "Other"],
] as const;

const statusLabels: Record<DocumentStatus, string> = {
  LOCAL_DRAFT: "Local draft",
  UPLOADED: "Added",
  PENDING_APPROVAL: "Pending review",
  APPROVED: "Review approved",
  REJECTED: "Returned",
  PUBLISHED: "Published to Knowledge Base",
  ARCHIVED: "Archived",
};

export function DocumentsWorkspace() {
  const searchParams = useSearchParams();
  const roleSnapshot = useSyncExternalStore(
    subscribeToPreviewRole,
    getPreviewRoleSnapshot,
    () => null,
  );
  const { role, error: roleError } = parsePreviewRole(roleSnapshot);
  const requirementId = searchParams.get("requirement") ?? "";
  const evidenceId = searchParams.get("evidence") ?? "";

  return (
    <DocumentsWorkspaceContent
      evidenceId={evidenceId}
      key={`${role}:${requirementId}:${evidenceId}`}
      requirementId={requirementId}
      role={role}
      roleError={roleError}
    />
  );
}

function DocumentsWorkspaceContent({
  role,
  roleError,
  requirementId,
  evidenceId,
}: {
  role: ReturnType<typeof parsePreviewRole>["role"];
  roleError: string;
  requirementId: string;
  evidenceId: string;
}) {
  const documentSnapshot = useSyncExternalStore(
    subscribeToDocuments,
    getDocumentsSnapshot,
    () => null,
  );
  const profileSnapshot = useSyncExternalStore(
    subscribeToBusinessProfile,
    getBusinessProfileSnapshot,
    () => null,
  );
  const { documents, error: documentError } =
    parseDocumentsSnapshot(documentSnapshot);
  const { profile, error: profileError } =
    parseBusinessProfileSnapshot(profileSnapshot);
  const user = getPreviewUser(role);
  const visibleDocuments = filterDocumentsForPreviewUser(documents, user);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [metadata, setMetadata] = useState<DocumentMetadata>(() => ({
    ...emptyDocumentMetadata,
    purpose: role === "CONTENT_CURATOR" ? "OFFICIAL_LEGAL_SOURCE" : "OWNER_EVIDENCE",
    relatedRequirementId: requirementId,
    relatedEvidenceId: evidenceId,
  }));
  const [suggestion, setSuggestion] = useState<MetadataSuggestion | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [processingProgress, setProcessingProgress] = useState(0);
  const [metadataConfirmed, setMetadataConfirmed] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const extractionRun = useRef(0);
  const progressTimer = useRef<number | null>(null);
  let checklistRequirements: ChecklistRequirement[] = [];
  let checklistError = "";
  if (
    role === "BUSINESS_OWNER" &&
    profileSnapshot &&
    profile.businessType &&
    !profileError &&
    !documentError
  ) {
    try {
      checklistRequirements = getChecklistRequirements(profile, documents);
    } catch (caught) {
      checklistError =
        caught instanceof Error
          ? caught.message
          : "Checklist data could not be read.";
    }
  }

  useEffect(
    () => () => {
      extractionRun.current += 1;
      if (progressTimer.current !== null) {
        window.clearInterval(progressTimer.current);
      }
    },
    [],
  );

  function updateMetadata<Key extends keyof DocumentMetadata>(
    key: Key,
    value: DocumentMetadata[Key],
  ) {
    setMetadata((current) => ({ ...current, [key]: value }));
    setMetadataConfirmed(false);
    setFormError("");
    setNotice("");
  }

  async function handleFileChange(file: File | null) {
    extractionRun.current += 1;
    const activeRun = extractionRun.current;
    if (progressTimer.current !== null) {
      window.clearInterval(progressTimer.current);
      progressTimer.current = null;
    }
    setSelectedFile(file);
    setSuggestion(null);
    setMetadataConfirmed(false);
    setFormError("");
    setNotice("");
    if (!file) {
      setIsProcessing(false);
      setProcessingProgress(0);
      return;
    }
    const uploadError = validateUploadFile({ name: file.name, size: file.size });
    if (uploadError) {
      setFormError(uploadError);
      setIsProcessing(false);
      return;
    }

    setMetadata({
      ...emptyDocumentMetadata,
      purpose:
        role === "CONTENT_CURATOR" ? "OFFICIAL_LEGAL_SOURCE" : "OWNER_EVIDENCE",
      relatedRequirementId: requirementId,
      relatedEvidenceId: evidenceId,
    });
    setIsProcessing(true);
    setProcessingProgress(8);
    progressTimer.current = window.setInterval(() => {
      setProcessingProgress((current) => Math.min(current + 13, 88));
    }, 70);
    try {
      const nextSuggestion = await suggestMetadataFromFileName(file.name);
      if (activeRun !== extractionRun.current) {
        return;
      }
      setSuggestion(nextSuggestion);
      setMetadata((current) => ({
        ...current,
        title: nextSuggestion.title,
        category: nextSuggestion.category,
        issuingAuthority: nextSuggestion.issuingAuthority,
        publicationDate: nextSuggestion.publicationDate,
        effectiveDate: nextSuggestion.effectiveDate,
        expiryDate: nextSuggestion.expiryDate,
        sourceClassification: nextSuggestion.sourceClassification,
        summary: nextSuggestion.summary,
        provisions: nextSuggestion.provisions,
      }));
      setProcessingProgress(100);
    } catch (caught) {
      if (activeRun === extractionRun.current) {
        setFormError(
          caught instanceof Error
            ? caught.message
            : "Metadata suggestions could not be prepared.",
        );
      }
    } finally {
      if (activeRun === extractionRun.current) {
        if (progressTimer.current !== null) {
          window.clearInterval(progressTimer.current);
          progressTimer.current = null;
        }
        setIsProcessing(false);
      }
    }
  }

  function handleCreateDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError("");
    setNotice("");
    if (!selectedFile || !suggestion) {
      setFormError("Choose a file and wait for suggestions before saving.");
      return;
    }
    if (isProcessing) {
      setFormError("Wait for suggestions to finish before saving.");
      return;
    }
    if (!metadataConfirmed) {
      setFormError("Confirm that the editable metadata is ready to save.");
      return;
    }
    const uploadError = validateUploadFile({
      name: selectedFile.name,
      size: selectedFile.size,
    });
    if (uploadError) {
      setFormError(uploadError);
      return;
    }
    try {
      const document = createLocalDocumentDraft(
        user,
        selectedFile.name,
        selectedFile.size,
        {
          ...metadata,
          purpose:
            role === "CONTENT_CURATOR"
              ? "OFFICIAL_LEGAL_SOURCE"
              : "OWNER_EVIDENCE",
        },
      );
      setSelectedFile(null);
      setSuggestion(null);
      setMetadataConfirmed(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setMetadata({
        ...emptyDocumentMetadata,
        purpose:
          role === "CONTENT_CURATOR"
            ? "OFFICIAL_LEGAL_SOURCE"
            : "OWNER_EVIDENCE",
        relatedRequirementId: requirementId,
        relatedEvidenceId: evidenceId,
      });
      setNotice(
        role === "BUSINESS_OWNER"
          ? `“${document.title}” is saved. Submit it for review when ready.`
          : `“${document.title}” is saved as a source draft.`,
      );
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "The document draft could not be saved.",
      );
    }
  }

  function runDocumentAction(
    action: () => DocumentRecord,
    success: string,
  ): boolean {
    setFormError("");
    setNotice("");
    try {
      const updated = action();
      setNotice(`${updated.title}: ${success}.`);
      return true;
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "The document action could not be completed.",
      );
      return false;
    }
  }

  return (
    <div className="documents-workspace">
      {(roleError || documentError || profileError || checklistError || formError) && (
        <div className="form-alert form-alert-error" role="alert">
          <ShieldAlert aria-hidden="true" size={17} />
          <span>
            {roleError || documentError || profileError || checklistError || formError}
          </span>
        </div>
      )}
      {notice && (
        <div className="form-alert form-alert-success" role="status">
          <Check aria-hidden="true" size={17} />
          <span>{notice}</span>
        </div>
      )}

      {role === "ADMINISTRATOR" ? (
        <AdminReviewQueue
          documents={visibleDocuments}
          onPublish={(id) =>
            runDocumentAction(
              () => publishLegalSource(id, role),
              "published to the Knowledge Base",
            )
          }
          onArchive={(id) =>
            runDocumentAction(
              () => archiveLegalSource(id, role),
              "archived from the Knowledge Base",
            )
          }
          onReview={(id, decision, note, sourceIdentityReviewed) =>
            runDocumentAction(
              () =>
                reviewDocument(
                  id,
                  role,
                  decision,
                  note,
                  sourceIdentityReviewed,
                ),
                decision === "APPROVE"
                  ? "review approved"
                  : "returned for revision",
            )
          }
        />
      ) : (
        <div className="documents-columns">
          <CommonDocumentUpload
            metadata={metadata}
            onChange={updateMetadata}
            onRequirementChange={(requirementId) => {
              const requirement = checklistRequirements.find(
                (item) => item.definition.id === requirementId,
              );
              const evidenceIndex =
                requirement?.definition.evidence.findIndex(
                  (item) => item.required,
                ) ?? -1;
              const selectedEvidenceIndex =
                evidenceIndex >= 0
                  ? evidenceIndex
                  : requirement?.definition.evidence.length
                    ? 0
                    : -1;
              const firstEvidence =
                selectedEvidenceIndex >= 0
                  ? requirement?.definition.evidence[selectedEvidenceIndex]
                  : undefined;
              updateMetadata("relatedRequirementId", requirementId);
              updateMetadata(
                "relatedEvidenceId",
                firstEvidence?.id ??
                  (requirement && selectedEvidenceIndex >= 0
                    ? `${requirement.definition.id}-evidence-${selectedEvidenceIndex}`
                    : ""),
              );
            }}
            onFileChange={handleFileChange}
            onSubmit={handleCreateDraft}
            role={role}
            requirements={checklistRequirements}
            isProfileSaved={Boolean(profileSnapshot && profile.businessName)}
            selectedFile={selectedFile}
            fileInputRef={fileInputRef}
            suggestion={suggestion}
            isProcessing={isProcessing}
            processingProgress={processingProgress}
            metadataConfirmed={metadataConfirmed}
            onConfirmationChange={setMetadataConfirmed}
            onDropFile={(event) => {
              event.preventDefault();
              void handleFileChange(event.dataTransfer.files[0] ?? null);
            }}
          />
          {requirementId && (
            <div className="requirement-context-note">
              <FileText aria-hidden="true" size={16} />
              <span>
                Linked checklist item: <strong>{requirementId}</strong>. Its
                status changes after evidence review.
              </span>
            </div>
          )}
          <DocumentList
            documents={visibleDocuments}
            role={role}
            onSubmit={(document) =>
              runDocumentAction(
                () => submitDocumentForReview(document.id, user),
                  "submitted for review",
              )
            }
            onRevise={(document, revisedMetadata) =>
              runDocumentAction(
                () =>
                  reviseRejectedSourceMetadata(
                    document.id,
                    user,
                    revisedMetadata,
                  ),
                "revised as local metadata only",
              )
            }
          />
        </div>
      )}

      <p className="document-review-note">
        Review and publication are recorded in this browser. Confirm source
        authenticity and current legal effect with the issuing authority.
      </p>
    </div>
  );
}

function CommonDocumentUpload({
  role,
  metadata,
  selectedFile,
  onChange,
  onRequirementChange,
  onFileChange,
  onSubmit,
  fileInputRef,
  requirements,
  isProfileSaved,
  suggestion,
  isProcessing,
  processingProgress,
  metadataConfirmed,
  onConfirmationChange,
  onDropFile,
}: {
  role: "BUSINESS_OWNER" | "CONTENT_CURATOR";
  metadata: DocumentMetadata;
  selectedFile: File | null;
  onChange: <Key extends keyof DocumentMetadata>(
    key: Key,
    value: DocumentMetadata[Key],
  ) => void;
  onRequirementChange: (requirementId: string) => void;
  onFileChange: (file: File | null) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  fileInputRef: RefObject<HTMLInputElement | null>;
  requirements: ChecklistRequirement[];
  isProfileSaved: boolean;
  suggestion: MetadataSuggestion | null;
  isProcessing: boolean;
  processingProgress: number;
  metadataConfirmed: boolean;
  onConfirmationChange: (confirmed: boolean) => void;
  onDropFile: (event: DragEvent<HTMLLabelElement>) => void;
}) {
  const isCurator = role === "CONTENT_CURATOR";
  const fileInputId = "document-file";
  const selectedRequirement = requirements.find(
    (item) => item.definition.id === metadata.relatedRequirementId,
  );
  const selectedEvidence = selectedRequirement?.definition.evidence.find(
    (item, index) =>
      (item.id ?? `${selectedRequirement.definition.id}-evidence-${index}`) ===
      metadata.relatedEvidenceId,
  );
  const saveDisabled =
    isProcessing ||
    !selectedFile ||
    !suggestion ||
    !metadataConfirmed ||
    (!isCurator && (!isProfileSaved || !selectedRequirement || !selectedEvidence));

  return (
    <form className="content-card document-draft-form" onSubmit={onSubmit}>
      <div className="content-card-heading">
        <span className="content-card-icon">
          {isCurator ? (
            <BookOpenIcon />
          ) : (
            <LockKeyhole aria-hidden="true" size={18} />
          )}
        </span>
        <div>
          <h3 className="content-card-title">
            {isCurator ? "Create source draft" : "Add private evidence"}
          </h3>
          <p className="form-section-copy">
            {isCurator
              ? "A curator prepares source metadata for administrator review and publication."
              : "Evidence stays in this browser until you submit it for review."}
          </p>
        </div>
      </div>

      <div className="form-grid">
        <div className="form-field form-field-wide">
          <span className="form-field-label">Select a document</span>
          <label
            className="document-dropzone"
            htmlFor={fileInputId}
            onDragOver={(event) => event.preventDefault()}
            onDrop={onDropFile}
          >
            <Upload aria-hidden="true" size={19} />
            <strong>
              {selectedFile ? selectedFile.name : "Drop a file or choose one"}
            </strong>
            <span>PDF, DOC, DOCX, PNG, JPG, or JPEG · maximum 10 MB</span>
            <input
              accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
              id={fileInputId}
              onChange={(event) =>
                onFileChange(event.currentTarget.files?.[0] ?? null)
              }
              ref={fileInputRef}
              type="file"
            />
          </label>
          <span className="form-hint">
            File contents are not uploaded or saved. Only the filename and
            confirmed metadata are kept in this browser.
          </span>
          {isProcessing && (
            <div className="document-processing">
              <span>Preparing suggestions</span>
              <progress
                aria-label="Preparing metadata suggestions"
                max={100}
                value={processingProgress}
              />
              <span>{processingProgress}%</span>
            </div>
          )}
          {suggestion && (
            <div className="document-suggestion-note">
              <strong>Editable filename suggestions</strong>
              <p>{suggestion.explanation}</p>
            </div>
          )}
        </div>

        <div className="form-field form-field-wide">
          <label htmlFor="document-title">Document title</label>
          <input
            id="document-title"
            onChange={(event) => onChange("title", event.target.value)}
            required
            value={metadata.title}
          />
        </div>

        {isCurator ? (
          <>
            <div className="form-field">
              <label htmlFor="document-category">Source category</label>
              <select
                id="document-category"
                onChange={(event) =>
                  onChange(
                    "category",
                    categoryOptions.find(
                      (option) => option[0] === event.target.value,
                    )?.[0] ?? "",
                  )
                }
                required
                value={metadata.category}
              >
                <option value="">Select category</option>
                {categoryOptions.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <TextField
              id="issuing-authority"
              label="Issuing authority"
              onChange={(value) => onChange("issuingAuthority", value)}
              required
              value={metadata.issuingAuthority}
            />
            <TextField
              id="source-classification"
              label="Source classification"
              onChange={(value) => onChange("sourceClassification", value)}
              required
              value={metadata.sourceClassification}
            />
            <TextField
              id="source-version"
              label="Version"
              onChange={(value) => onChange("version", value)}
              value={metadata.version}
            />
            <TextField
              id="publication-date"
              label="Publication date"
              onChange={(value) => onChange("publicationDate", value)}
              value={metadata.publicationDate}
              type="date"
            />
            <TextField
              id="effective-date"
              label="Effective date"
              onChange={(value) => onChange("effectiveDate", value)}
              value={metadata.effectiveDate}
              type="date"
            />
            <TextField
              id="expiry-date"
              label="Expiry or review date"
              onChange={(value) => onChange("expiryDate", value)}
              value={metadata.expiryDate}
              type="date"
            />
            <div className="form-field form-field-wide">
              <label htmlFor="source-summary">Curator summary</label>
              <textarea
                id="source-summary"
                onChange={(event) => onChange("summary", event.target.value)}
                rows={3}
                value={metadata.summary}
              />
              <span className="form-hint">
                Draft summaries are not legal advice and are shared only after
                review.
              </span>
            </div>
            <div className="form-field form-field-wide">
              <label htmlFor="source-provisions">Relevant provisions (optional)</label>
              <textarea
                id="source-provisions"
                onChange={(event) =>
                  onChange(
                    "provisions",
                    event.target.value
                      .split(/\r?\n/)
                      .map((line) => line.trim())
                      .filter(Boolean),
                  )
                }
                placeholder="One provision reference per line; enter only after checking the official source."
                rows={3}
                value={metadata.provisions.join("\n")}
              />
            </div>
          </>
        ) : (
          <>
            <div className="form-field form-field-wide">
              <label htmlFor="related-requirement">Related checklist item</label>
              <select
                id="related-requirement"
                onChange={(event) => onRequirementChange(event.target.value)}
                required
                value={metadata.relatedRequirementId}
              >
                <option value="">Select a checklist item</option>
                {requirements.map(({ definition }) => (
                  <option key={definition.id} value={definition.id}>
                    {definition.title}
                  </option>
                ))}
              </select>
              {selectedRequirement?.definition.isDemonstration && (
                <span className="form-hint">
                  Sample workflow item; not a legal requirement.
                </span>
              )}
            </div>
            {selectedRequirement && (
              <div className="form-field form-field-wide">
                <label htmlFor="related-evidence">Evidence item</label>
                <select
                  id="related-evidence"
                  onChange={(event) =>
                    onChange("relatedEvidenceId", event.target.value)
                  }
                  required
                  value={metadata.relatedEvidenceId}
                >
                  <option value="">Select evidence item</option>
                  {selectedRequirement.definition.evidence.map(
                    (item, index) => (
                      <option
                        key={item.id ?? `${selectedRequirement.definition.id}-${index}`}
                        value={
                          item.id ??
                          `${selectedRequirement.definition.id}-evidence-${index}`
                        }
                      >
                        {item.description}
                      </option>
                    ),
                  )}
                </select>
              </div>
            )}
          </>
        )}
      </div>

      {!isCurator && !isProfileSaved && (
        <p className="form-hint">
          Save a Business Profile before adding owner evidence.
        </p>
      )}
      <label className="document-metadata-confirmation">
        <input
          checked={metadataConfirmed}
          onChange={(event) => onConfirmationChange(event.target.checked)}
          required
          type="checkbox"
        />
        <span>
          I reviewed the suggestions and approve saving this metadata.
        </span>
      </label>
      <button
        className="primary-button document-create-button"
        disabled={saveDisabled}
        type="submit"
      >
        <Upload aria-hidden="true" size={15} />
        {isCurator ? "Save source draft" : "Save evidence"}
      </button>
    </form>
  );
}

function TextField({
  id,
  label,
  value,
  onChange,
  required = false,
  type = "text",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  type?: "text" | "date";
}) {
  return (
    <div className="form-field">
      <label htmlFor={id}>
        {label}
        {required && <span className="required-mark"> *</span>}
      </label>
      <input
        id={id}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        type={type}
        value={value}
      />
    </div>
  );
}

function DocumentList({
  documents,
  role,
  onSubmit,
  onRevise,
}: {
  documents: DocumentRecord[];
  role: "BUSINESS_OWNER" | "CONTENT_CURATOR";
  onSubmit: (document: DocumentRecord) => void;
  onRevise: (
    document: DocumentRecord,
    metadata: DocumentMetadata,
  ) => boolean;
}) {
  return (
    <section className="content-card document-list">
      <div className="document-list-heading">
        <h3 className="content-card-title">
          {role === "BUSINESS_OWNER" ? "My private evidence" : "My source drafts"}
        </h3>
        <span>{documents.length}</span>
      </div>
      {documents.length === 0 ? (
        <div className="document-list-empty">
          <FileText aria-hidden="true" size={22} />
          <p>No documents have been added yet.</p>
        </div>
      ) : (
        <div className="document-records">
          {documents.map((document) => (
            <article className="document-record" key={document.id}>
              <div className="document-record-title">
                <strong>{document.title}</strong>
                <span>{document.fileName}</span>
              </div>
              <span className={`status-chip document-status-${document.status.toLowerCase()}`}>
                {statusLabels[document.status]}
              </span>
              {document.reviewerNote && (
                <p className="document-reviewer-note">
                  Reviewer note: {document.reviewerNote}
                </p>
              )}
              {role === "CONTENT_CURATOR" &&
                document.status === "REJECTED" && (
                  <RejectedSourceEditor
                    document={document}
                    onSave={(metadata) => onRevise(document, metadata)}
                  />
                )}
              {(document.status === "LOCAL_DRAFT" ||
                document.status === "UPLOADED") && (
                <button
                  className="secondary-button"
                  onClick={() => onSubmit(document)}
                  type="button"
                >
                  Submit for review
                </button>
              )}
              {document.relatedRequirementId && (
                <Link
                  className="text-link"
                  href={`/legal/checklist?requirement=${encodeURIComponent(document.relatedRequirementId)}`}
                >
                  Return to linked checklist
                  <ArrowUpRight aria-hidden="true" size={14} />
                </Link>
              )}
              {role === "BUSINESS_OWNER" &&
                document.status === "REJECTED" &&
                document.relatedRequirementId &&
                document.relatedEvidenceId && (
                  <Link
                    className="text-link"
                    href={`/legal/documents?requirement=${encodeURIComponent(document.relatedRequirementId)}&evidence=${encodeURIComponent(document.relatedEvidenceId)}`}
                  >
                    Upload replacement metadata
                    <Upload aria-hidden="true" size={14} />
                  </Link>
                )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function RejectedSourceEditor({
  document,
  onSave,
}: {
  document: DocumentRecord;
  onSave: (metadata: DocumentMetadata) => boolean;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [metadata, setMetadata] = useState<DocumentMetadata>(() => ({
    ...emptyDocumentMetadata,
    ...document,
    purpose: "OFFICIAL_LEGAL_SOURCE",
    relatedRequirementId: "",
    relatedEvidenceId: "",
    businessId: "",
    provisions: document.provisions,
  }));

  function update<Key extends keyof DocumentMetadata>(
    key: Key,
    value: DocumentMetadata[Key],
  ) {
    setMetadata((current) => ({ ...current, [key]: value }));
  }

  function submitRevision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (onSave(metadata)) {
      setIsEditing(false);
    }
  }

  if (!isEditing) {
    return (
      <button
        className="secondary-button"
        onClick={() => setIsEditing(true)}
        type="button"
      >
        Revise returned metadata
      </button>
    );
  }

  return (
    <form className="source-revision-form" onSubmit={submitRevision}>
      <p className="form-hint">
        The original filename is kept. This form updates metadata only.
      </p>
      <TextField
        id={`revision-title-${document.id}`}
        label="Source title"
        onChange={(value) => update("title", value)}
        required
        value={metadata.title}
      />
      <div className="form-field">
        <label htmlFor={`revision-category-${document.id}`}>Category</label>
        <select
          id={`revision-category-${document.id}`}
          onChange={(event) =>
            update(
              "category",
              categoryOptions.find(
                (option) => option[0] === event.target.value,
              )?.[0] ?? "",
            )
          }
          required
          value={metadata.category}
        >
          <option value="">Select category</option>
          {categoryOptions.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <TextField
        id={`revision-authority-${document.id}`}
        label="Issuing authority"
        onChange={(value) => update("issuingAuthority", value)}
        required
        value={metadata.issuingAuthority}
      />
      <TextField
        id={`revision-classification-${document.id}`}
        label="Source classification"
        onChange={(value) => update("sourceClassification", value)}
        required
        value={metadata.sourceClassification}
      />
      <TextField
        id={`revision-version-${document.id}`}
        label="Version"
        onChange={(value) => update("version", value)}
        value={metadata.version}
      />
      <TextField
        id={`revision-publication-${document.id}`}
        label="Publication date"
        onChange={(value) => update("publicationDate", value)}
        type="date"
        value={metadata.publicationDate}
      />
      <TextField
        id={`revision-effective-${document.id}`}
        label="Effective date"
        onChange={(value) => update("effectiveDate", value)}
        type="date"
        value={metadata.effectiveDate}
      />
      <TextField
        id={`revision-expiry-${document.id}`}
        label="Expiry or review date"
        onChange={(value) => update("expiryDate", value)}
        type="date"
        value={metadata.expiryDate}
      />
      <div className="form-field">
        <label htmlFor={`revision-summary-${document.id}`}>Curator summary</label>
        <textarea
          id={`revision-summary-${document.id}`}
          onChange={(event) => update("summary", event.target.value)}
          rows={3}
          value={metadata.summary}
        />
      </div>
      <div className="form-field">
        <label htmlFor={`revision-provisions-${document.id}`}>
          Recorded provisions
        </label>
        <textarea
          id={`revision-provisions-${document.id}`}
          onChange={(event) =>
            update(
              "provisions",
              event.target.value
                .split(/\r?\n/)
                .map((line) => line.trim())
                .filter(Boolean),
            )
          }
          rows={3}
          value={metadata.provisions.join("\n")}
        />
      </div>
      <div className="review-actions">
        <button
          className="secondary-button"
          onClick={() => setIsEditing(false)}
          type="button"
        >
          Cancel
        </button>
        <button className="primary-button" type="submit">
          Save revised metadata
        </button>
      </div>
    </form>
  );
}

function AdminReviewQueue({
  documents,
  onReview,
  onPublish,
  onArchive,
}: {
  documents: DocumentRecord[];
  onReview: (
    id: string,
    decision: "APPROVE" | "REJECT",
    note: string,
    sourceIdentityReviewed: boolean,
  ) => void;
  onPublish: (id: string) => void;
  onArchive: (id: string) => void;
}) {
  return (
    <section className="content-card admin-review-queue">
      <div className="document-list-heading">
        <div>
          <h3 className="content-card-title">Review and publication queue</h3>
          <p className="form-section-copy">
            Review submitted evidence and prepare source records for publication.
          </p>
        </div>
        <span>{documents.length}</span>
      </div>
      {documents.length === 0 ? (
        <div className="document-list-empty">
          <Check aria-hidden="true" size={22} />
          <p>No records are waiting for review.</p>
        </div>
      ) : (
        <div className="document-records">
          {documents.map((document) => (
            <AdminDocumentRecord
              document={document}
              key={document.id}
              onArchive={onArchive}
              onPublish={onPublish}
              onReview={onReview}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function AdminDocumentRecord({
  document,
  onReview,
  onPublish,
  onArchive,
}: {
  document: DocumentRecord;
  onReview: (
    id: string,
    decision: "APPROVE" | "REJECT",
    note: string,
    sourceIdentityReviewed: boolean,
  ) => void;
  onPublish: (id: string) => void;
  onArchive: (id: string) => void;
}) {
  const [note, setNote] = useState("");
  const [sourceIdentityReviewed, setSourceIdentityReviewed] = useState(false);
  const purposeLabel =
    document.purpose === "OWNER_EVIDENCE"
      ? "Private owner evidence"
      : "Legal source record";

  return (
    <article className="document-record admin-document-record">
      <div className="document-record-title">
        <strong>{document.title}</strong>
        <span>{purposeLabel} · {document.fileName}</span>
      </div>
      <span className={`status-chip document-status-${document.status.toLowerCase()}`}>
        {statusLabels[document.status]}
      </span>
      {document.purpose === "OFFICIAL_LEGAL_SOURCE" && (
        <>
          <dl className="source-review-metadata">
            <div><dt>Authority</dt><dd>{document.issuingAuthority}</dd></div>
            <div><dt>Classification</dt><dd>{document.sourceClassification}</dd></div>
            <div><dt>Version</dt><dd>{document.version || "Not specified"}</dd></div>
            <div><dt>Publication date</dt><dd>{document.publicationDate || "Not recorded"}</dd></div>
            <div><dt>Effective date</dt><dd>{document.effectiveDate || "Not recorded"}</dd></div>
            <div><dt>Review date</dt><dd>{document.expiryDate || "Not recorded"}</dd></div>
          </dl>
          {document.summary && (
            <p className="document-reviewer-note">
              Curator summary: {document.summary}
            </p>
          )}
          {document.provisions.length > 0 && (
            <ul className="source-review-provisions">
              {document.provisions.map((provision, index) => (
                <li key={`${document.id}-provision-${index}`}>{provision}</li>
              ))}
            </ul>
          )}
        </>
      )}
      {document.status === "PENDING_APPROVAL" && (
        <>
          <label className="visually-hidden" htmlFor={`review-note-${document.id}`}>
            Reviewer note for {document.title}
          </label>
          <textarea
            id={`review-note-${document.id}`}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Required when returning a record; optional for approval"
            rows={2}
            value={note}
          />
          {document.purpose === "OFFICIAL_LEGAL_SOURCE" && (
            <label className="source-review-confirmation">
              <input
                checked={sourceIdentityReviewed}
                onChange={(event) =>
                  setSourceIdentityReviewed(event.target.checked)
                }
                type="checkbox"
              />
              <span>
                I verified the source identity and metadata with the issuing
                authority.
              </span>
            </label>
          )}
          <div className="review-actions">
            <button
              className="secondary-button"
              disabled={!note.trim()}
              onClick={() =>
                onReview(document.id, "REJECT", note, sourceIdentityReviewed)
              }
              type="button"
            >
              Request changes
            </button>
            <button
              className="primary-button"
              onClick={() =>
                onReview(document.id, "APPROVE", note, sourceIdentityReviewed)
              }
              type="button"
            >
              Approve
            </button>
          </div>
        </>
      )}
      {document.purpose === "OFFICIAL_LEGAL_SOURCE" &&
        document.status === "APPROVED" && (
          <button
            className="primary-button"
            onClick={() => onPublish(document.id)}
            type="button"
          >
            Publish to Knowledge Base
          </button>
        )}
      {document.purpose === "OFFICIAL_LEGAL_SOURCE" &&
        document.status === "PUBLISHED" && (
          <button
            className="secondary-button"
            onClick={() => onArchive(document.id)}
            type="button"
          >
            <Archive aria-hidden="true" size={14} />
            Archive source
          </button>
        )}
      {document.purpose === "OWNER_EVIDENCE" && document.status === "APPROVED" && (
        <p className="document-reviewer-note">
          Evidence review is complete. Checklist status updates only when all
          required linked evidence is approved.
        </p>
      )}
      {document.reviewerNote && (
        <p className="document-reviewer-note">Review note: {document.reviewerNote}</p>
      )}
    </article>
  );
}

function BookOpenIcon() {
  return <FileText aria-hidden="true" size={18} />;
}
