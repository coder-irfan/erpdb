'use client'

import DatabaseContractDrawer from './drawers/DatabaseContractDrawer'
import DatabaseContractsTable from './tables/DatabaseContractsTable'
import ContractPrintModal from './ContractPrintModal'
import WebsiteContractsView from './WebsiteContractsView'

const DatabaseContractsView = ({ databaseDictionary, ...props }) => (
  <WebsiteContractsView
    {...props}
    technicalDictionary={databaseDictionary}
    serviceTypeValue='DATABASE'
    statsVariant='database'
    DrawerComponent={DatabaseContractDrawer}
    TableComponent={DatabaseContractsTable}
    PrintComponent={ContractPrintModal}
  />
)

export default DatabaseContractsView
