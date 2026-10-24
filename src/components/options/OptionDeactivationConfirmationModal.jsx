'use client'

import ConfirmationDeleteModal from '@/components/dialogs/ConfirmationDeleteModal'

const formatMessage = (template, values) =>
  Object.entries(values).reduce((message, [key, value]) => message.replaceAll(`{${key}}`, String(value)), template)

const OptionDeactivationConfirmationModal = ({ open, target, loading, locale, dictionary, onConfirm, onClose }) => {
  const messages = dictionary?.messages || {}

  return (
    <ConfirmationDeleteModal
      open={open}
      color='warning'
      title={messages.deactivationInUseTitle || 'Deactivate option in use?'}
      description={formatMessage(
        messages.deactivationInUseWarning ||
          '{count} existing record(s) use this option. They will retain it as historical data, but it will no longer be available for new records.',
        { count: target?.usageCount || 0 }
      )}
      itemName={target?.name}
      confirmText={messages.deactivationInUseConfirm || 'Deactivate anyway'}
      cancelText={dictionary?.common?.cancel || 'Cancel'}
      locale={locale}
      loading={loading}
      onConfirm={onConfirm}
      onClose={onClose}
    />
  )
}

export default OptionDeactivationConfirmationModal
