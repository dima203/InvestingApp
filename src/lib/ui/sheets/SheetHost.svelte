<script lang="ts">
  import { app } from '../../state.svelte';
  import IncomeSheet from './IncomeSheet.svelte';
  import GoalSheet from './GoalSheet.svelte';
  import ModeSheet from './ModeSheet.svelte';
  import CushionSheet from './CushionSheet.svelte';
  import DnpsSheet from './DnpsSheet.svelte';
  import RatesSheet from './RatesSheet.svelte';
  import SimulatorSheet from './SimulatorSheet.svelte';
  import ProfilesSheet from './ProfilesSheet.svelte';
  import DataSheet from './DataSheet.svelte';
  import HelpSheet from './HelpSheet.svelte';
  import ZenSheet from './ZenSheet.svelte';
  import AboutSheet from './AboutSheet.svelte';
  import CapitalSheet from './CapitalSheet.svelte';
  import BalancesSheet from './BalancesSheet.svelte';
  import HistorySheet from './HistorySheet.svelte';
  import SyncSheet from './SyncSheet.svelte';
  import GoalPurchaseSheet from './GoalPurchaseSheet.svelte';
  import ThemeSheet from './ThemeSheet.svelte';
  import OnboardingSheet from './OnboardingSheet.svelte';
</script>

{#if app.sheet === 'income'}
  <IncomeSheet />
{:else if app.sheet === 'goal'}
  <GoalSheet />
{:else if app.sheet === 'mode'}
  <ModeSheet />
{:else if app.sheet === 'cushion'}
  <CushionSheet />
{:else if app.sheet === 'dnps'}
  <DnpsSheet />
{:else if app.sheet === 'rates'}
  <RatesSheet />
{:else if app.sheet === 'simulator'}
  <SimulatorSheet />
{:else if app.sheet === 'profiles'}
  <ProfilesSheet />
{:else if app.sheet === 'data'}
  <DataSheet />
{:else if app.sheet === 'help'}
  <HelpSheet />
{:else if app.sheet === 'zen'}
  <ZenSheet />
{:else if app.sheet === 'about'}
  <AboutSheet />
{:else if app.sheet === 'capital'}
  <CapitalSheet />
{:else if app.sheet === 'balances'}
  <BalancesSheet />
{:else if app.sheet === 'history'}
  <HistorySheet />
{:else if app.sheet === 'sync'}
  <SyncSheet />
{:else if app.sheet === 'purchase'}
  <GoalPurchaseSheet />
{:else if app.sheet === 'theme'}
  <ThemeSheet />
{:else if app.sheet === 'onboarding'}
  <OnboardingSheet />
{/if}
