'use client'

import { Activity, Wrench } from 'lucide-react'

import { HomeLink, SystemPage, useSystemPagesDictionary } from '@/components/system/SystemPage'

const MaintenancePage = () => {
  const dictionary = useSystemPagesDictionary()

  return (
    <SystemPage
      tone='maintenance'
      icon={props => <Wrench {...props} className='size-16' />}
      title={dictionary.maintenance.title}
      description={dictionary.maintenance.description}
    >
      <div className='mt-6 flex items-center gap-3 rounded-2xl border border-[#269b79]/20 bg-[#e8f8f1]/70 p-4 text-start dark:border-[#7ee0bb]/20 dark:bg-[#153429]/60'>
        <span className='flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#269b79]/15 text-[#16775a] dark:text-[#91e7c5]'>
          <Activity className='size-5' aria-hidden='true' />
        </span>
        <div>
          <p className='text-sm font-semibold text-[#145642] dark:text-[#c3f7df]'>{dictionary.maintenance.status}</p>
          <p className='mt-0.5 text-sm text-[#4b8270] dark:text-[#9bcfb9]'>
            {dictionary.maintenance.expectedCompletion}
          </p>
        </div>
      </div>
      <div className='mt-7 flex justify-center'>
        <HomeLink tone='maintenance' />
      </div>
    </SystemPage>
  )
}

export default MaintenancePage
