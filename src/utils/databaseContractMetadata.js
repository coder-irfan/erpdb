import {
  parseWebsiteContractMetadata,
  serializeWebsiteContractMetadata
} from './websiteContractMetadata'

export const parseDatabaseContractMetadata = metadata => parseWebsiteContractMetadata(metadata)

export const serializeDatabaseContractMetadata = data => {
  try {
    return serializeWebsiteContractMetadata(data)
  } catch (cause) {
    const error = new Error(cause.message || 'Invalid database contract metadata.')

    error.code = 'INVALID_DATABASE_CONTRACT_METADATA'
    throw error
  }
}
