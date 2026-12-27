import React from 'react';
import { VolunteerEngagement } from '../types';
import { LongText } from './LongText';

export function VolunteerDescriptions({ item, surface }: {
  item: VolunteerEngagement;
  surface: 'frontend' | 'cv';
}) {
  const showShort = surface === 'cv'
    ? item.shortDescriptionShowInCv !== false
    : item.shortDescriptionShowInFrontend !== false;
  const showFull = surface === 'cv'
    ? item.descriptionShowInCv === true
    : item.descriptionShowInFrontend !== false;
  return (
    <LongText
      texts={[showShort ? item.shortDescription : undefined, showFull ? item.description : undefined]}
      surface={surface}
    />
  );
}
