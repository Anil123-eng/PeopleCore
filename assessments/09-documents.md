# Assessment 9: Document Management

## Overview
This assessment covers employee document storage, categorization, confidentiality, and access control.

## Requirements Implemented

### 9.1 Documents Module
**Endpoints**:
- `GET /api/documents` - Paginated, filterable documents
- `GET /api/documents/:id` - Document detail (with confidential check)
- `POST /api/documents` - Upload document (all authenticated)
- `PATCH /api/documents/:id` - Update metadata (owner, hr_officer, administrator)
- `DELETE /api/documents/:id` - Delete (administrator, hr_officer)

**Filters**: employeeId, type, isConfidential
**Access Control**:
- Employees: Own documents only, no confidential
- Managers/HR: Department documents, confidential allowed
- Admins: All documents

### 9.2 Document Types (ENUM)
- `contract` - Employment contracts
- `id_proof` - Identity documents (passport, ID card)
- `address_proof` - Utility bills, rental agreements
- `bank_details` - Bank account verification
- `tax_document` - Tax forms, certificates
- `performance_review` - Signed review documents
- `medical_certificate` - Medical leave certificates
- `other` - Miscellaneous

### 9.3 Document Fields
- Employee reference
- Type (ENUM)
- Name, description
- File URL (cloud storage path)
- File size (bytes)
- MIME type
- Uploaded by (user reference)
- Expiry date (for visas, certifications)
- Confidential flag
- Metadata (JSONB - flexible attributes)
- Timestamps

### 9.4 Business Rules
- Employees can only upload own documents
- Confidential documents hidden from employees
- Expiry tracking for compliance
- Metadata for extensibility (document number, issuing authority, etc.)
- Soft delete not implemented - hard delete for compliance

### 9.5 Frontend Pages
- `frontend/src/app/documents/page.tsx` - List with type, confidentiality filters
- `frontend/src/app/documents/[id]/page.tsx` - Detail with download
- `frontend/src/app/documents/new/page.tsx` - Upload form (drag-drop)
- `frontend/src/app/documents/[id]/edit/page.tsx` - Metadata edit

### 9.6 Upload Features
- File validation (type, size - max 10MB)
- Drag & drop zone
- Progress indicator
- Multiple file support
- Preview for images/PDFs

## Verification Commands

```bash
# Upload document
curl -X POST http://localhost:3001/api/documents \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"employeeId":"...","type":"contract","name":"Employment Contract","description":"Signed contract","fileUrl":"https://storage.example.com/docs/contract.pdf","fileSize":102400,"mimeType":"application/pdf","expiresAt":"2025-12-31","isConfidential":true}'

# List with filters
curl -X GET "http://localhost:3001/api/documents?type=contract&isConfidential=false" \
  -H "Authorization: Bearer <token>"

# Get document (employee blocked from confidential)
curl -X GET http://localhost:3001/api/documents/<id> \
  -H "Authorization: Bearer <employee_token>"
# Returns 403 if confidential
```

## Files Created/Modified
- `backend/src/modules/documents/routes.ts` - Full CRUD + access control
- `frontend/src/app/documents/page.tsx` - List page
- `frontend/src/app/documents/[id]/page.tsx` - Detail page
- `frontend/src/app/documents/new/page.tsx` - Upload form
- `frontend/src/app/documents/[id]/edit/page.tsx` - Edit form
- `shared/src/validators/index.ts` - Document schemas
- `backend/src/db/schema/documents.ts` - Documents table