import * as React from 'react'
import { Accordion } from '@base-ui/react/accordion'

/** Sections that open on their own; any number can be open at once. */
export function UiAccordion(props: ReactComponentWrapper) {
  return <Accordion.Root multiple>{props.children}</Accordion.Root>
}

interface SectionProps {
  icon?: React.ReactNode
  title: string
  children: React.ReactNode
}

// A closed panel unmounts, so its links leave the tab order. Its height animates from Base UI's measured
// `--accordion-panel-height`.
UiAccordion.Section = function UiAccordionSection(props: SectionProps) {
  return (
    <Accordion.Item className="border-b border-neutral-800">
      <Accordion.Header>
        <Accordion.Trigger className="group flex w-full cursor-pointer items-center gap-4 py-3.5 text-left text-base font-bold">
          {props.icon && <span className="leading-none text-neutral-400">{props.icon}</span>}
          <span className="flex-1">{props.title}</span>
          <i
            className="fa fa-angle-down px-2 leading-none text-neutral-400 transition-transform duration-200 ease-out-soft group-data-panel-open:rotate-180"
            aria-hidden="true"
          />
        </Accordion.Trigger>
      </Accordion.Header>

      <Accordion.Panel className="h-(--accordion-panel-height) overflow-hidden transition-[height] duration-200 ease-out-soft data-ending-style:h-0 data-starting-style:h-0 motion-reduce:transition-none">
        <div className="pb-5">{props.children}</div>
      </Accordion.Panel>
    </Accordion.Item>
  )
}
