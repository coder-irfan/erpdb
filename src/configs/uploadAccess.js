export const PUBLIC_UPLOAD_DIRECTORIES = Object.freeze(['favicons', 'images', 'logos', 'profiles'])

export const CONFIDENTIAL_UPLOAD_POLICIES = Object.freeze({
  'expense-receipts': Object.freeze({ permissions: ['finance_expense:download_attachment'] }),
  'staff-documents': Object.freeze({ permissions: ['hrm_staff_documents:read'], enforceStaffDocumentVisibility: true }),
  'support-attachments': Object.freeze({ permissions: ['support.tickets.view'] }),
  'task-attachments': Object.freeze({ permissions: ['tasks_attachments:read'], enforceTaskVisibility: true })
})

export const isPublicUploadDirectory = directory => PUBLIC_UPLOAD_DIRECTORIES.includes(directory)

export const getConfidentialUploadPolicy = directory => CONFIDENTIAL_UPLOAD_POLICIES[directory] || null
