import React from 'react';
import { Header, type HeaderProps } from './Header';

export type AppHeaderProps = HeaderProps;

/**
 * Part 5 application header. Thin, backwards-compatible wrapper around the
 * upgraded `Header` (adds the optional `eyebrow` overline).
 */
export function AppHeader(props: AppHeaderProps) {
  return <Header {...props} />;
}
