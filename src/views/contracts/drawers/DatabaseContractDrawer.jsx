'use client'

import {
  parseDatabaseContractMetadata,
  serializeDatabaseContractMetadata
} from '@/utils/databaseContractMetadata'

import WebsiteContractDrawer from '../WebsiteContractDrawer'

const DatabaseContractDrawer = props => (
  <WebsiteContractDrawer
    {...props}
    websiteDictionary={props.databaseDictionary}
    serviceTypeValue='DATABASE'
    parseMetadata={parseDatabaseContractMetadata}
    serializeMetadata={serializeDatabaseContractMetadata}
  />
)

export default DatabaseContractDrawer
