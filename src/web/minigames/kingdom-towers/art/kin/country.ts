// The shelf of the country: every name a map can ask for, with the shapes it can have.
import type { Shelf } from '../../scene/country'
import { COLOSSAL } from './countryBeasts'
import { FIELDS } from './countryFields'
import { GIANTS } from './countryGiants'
import { HAUNTS } from './countryHaunts'
import { PEAKS } from './countryPeaks'
import { PLACES } from './countryPlaces'
import { STREET } from './countryStreet'
import { TOWN } from './countryTown'
import { WONDERS } from './countryWonders'

export const COUNTRY: Shelf = { ...TOWN, ...STREET, ...PEAKS, ...GIANTS, ...COLOSSAL, ...WONDERS, ...FIELDS, ...PLACES, ...HAUNTS }
