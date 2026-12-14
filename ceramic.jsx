import React from 'react';
import {OynProvider, ceramic, useMaterial} from '@oyn/react';
import {Button} from '@heroui/react/button';
import {Card} from '@heroui/react/card';
import {Input} from '@heroui/react/input';
import {Label} from '@heroui/react/label';
import {Switch} from '@heroui/react/switch';
import {Tabs} from '@heroui/react/tabs';
import {Modal} from '@heroui/react/modal';

const CARD_OPTS = Object.freeze({maxElevation: 8});
const CONTROL_OPTS = Object.freeze({maxElevation: 24});
const RECESS_OPTS = Object.freeze({maxElevation: 0});
const THUMB_OPTS = Object.freeze({maxElevation: 12});

export {OynProvider};

export function CeramicCard({children, className = '', ...props}) {
  const ref = useMaterial({material: ceramic, props: CARD_OPTS});
  return <Card ref={ref} data-oyn-card="" className={className} {...props}>{children}</Card>;
}

export function CeramicButton({variant = 'secondary', className = '', children, ...props}) {
  const ref = useMaterial({material: ceramic, props: CONTROL_OPTS});
  return (
    <Button
      ref={ref}
      variant={variant}
      data-oyn-control=""
      data-oyn-button={variant}
      className={className}
      {...props}
    >
      {children}
    </Button>
  );
}

export function CeramicButtonGroup({single = false, className = '', children, ...props}) {
  return (
    <div
      role="group"
      data-oyn-button-group="horizontal"
      className={`ceramic-btn-group${single ? ' single' : ''} ${className}`.trim()}
      {...props}
    >
      {children}
    </div>
  );
}

export function CeramicRecess({as: Tag = 'div', className = '', children, ...props}) {
  const ref = useMaterial({material: ceramic, props: RECESS_OPTS});
  return <Tag ref={ref} data-oyn-recess="" className={`recess-well ${className}`.trim()} {...props}>{children}</Tag>;
}

export function CeramicInput({wrapperClassName = '', className = '', ...props}) {
  const ref = useMaterial({material: ceramic, props: RECESS_OPTS});
  return (
    <div ref={ref} data-oyn-recess="" data-oyn-input="" className={`ceramic-input-wrap ${wrapperClassName}`.trim()}>
      <Input variant="secondary" className={className} {...props}/>
    </div>
  );
}

export function CeramicSelect({className = '', children, ...props}) {
  const ref = useMaterial({material: ceramic, props: CONTROL_OPTS});
  return (
    <div ref={ref} data-oyn-control="" data-oyn-button="secondary" className={`ceramic-select-wrap ${className}`.trim()}>
      <select className="ceramic-select-field" {...props}>{children}</select>
    </div>
  );
}

export function CeramicNavIndicator({index}) {
  const ref = useMaterial({material: ceramic, props: CONTROL_OPTS});
  return (
    <span
      ref={ref}
      aria-hidden="true"
      data-oyn-control=""
      data-oyn-button="secondary"
      className="side-nav-indicator"
      style={{'--nav-index': index}}
    />
  );
}

export function CeramicTabsList({children, ...props}) {
  const ref = useMaterial({material: ceramic, props: RECESS_OPTS});
  return <Tabs.List ref={ref} data-oyn-recess="" data-oyn-track="" {...props}>{children}</Tabs.List>;
}

export function CeramicTabsIndicator(props) {
  const ref = useMaterial({material: ceramic, props: CONTROL_OPTS});
  return <Tabs.Indicator ref={ref} data-oyn-control="" data-oyn-button="secondary" data-oyn-indicator="" {...props}/>;
}

export function CeramicSwitchControl({children, className = '', ...props}) {
  const trackRef = useMaterial({material: ceramic, props: RECESS_OPTS});
  const thumbRef = useMaterial({material: ceramic, props: THUMB_OPTS});
  return (
    <Switch.Control ref={trackRef} data-oyn-recess="" data-oyn-switch-track="" className={className} {...props}>
      <Switch.Thumb ref={thumbRef} data-oyn-control="" data-oyn-switch-thumb=""/>
      {children}
    </Switch.Control>
  );
}

export function CeramicToggle({label, selected, onChange}) {
  return (
    <Switch size="sm" isSelected={selected} onChange={onChange}>
      <CeramicSwitchControl/>
      <Switch.Content><Label>{label}</Label></Switch.Content>
    </Switch>
  );
}

export function CeramicModalDialog({children, className = '', ...props}) {
  const ref = useMaterial({material: ceramic, props: CARD_OPTS});
  return <Modal.Dialog ref={ref} data-oyn-card="" className={className} {...props}>{children}</Modal.Dialog>;
}
