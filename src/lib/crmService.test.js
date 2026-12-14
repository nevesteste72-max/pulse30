import { describe, it, expect } from 'vitest'
import { KANBAN_COLUMNS, resolveKanbanColumn, computeCRMMetrics } from './crmService.js'
import { renewalDisclosure } from './pricing.js'

describe('CRM Kanban pipeline helpers', () => {
  it('defines the 5 core pipeline columns in funnel order', () => {
    expect(KANBAN_COLUMNS.map(c => c.id)).toEqual([
      'unpaid',
      'contacted',
      'trial_active',
      'subscribed',
      'cancelled'
    ])
  })

  it('routes Stripe states into the right default Kanban columns', () => {
    expect(resolveKanbanColumn({ id: 'cs_1', status: 'unpaid' })).toBe('unpaid')
    expect(resolveKanbanColumn({ id: 'sub_1', status: 'trial_active', cancel_at_period_end: false })).toBe('trial_active')
    expect(resolveKanbanColumn({ id: 'sub_2', status: 'subscribed', cancel_at_period_end: false })).toBe('subscribed')
    expect(resolveKanbanColumn({ id: 'sub_3', status: 'subscribed', cancel_at_period_end: true })).toBe('cancelled')
    expect(resolveKanbanColumn({ id: 'sub_4', status: 'cancelled' })).toBe('cancelled')
  })

  it('places contacted unpaid leads and cancelled users in the recovery column', () => {
    expect(resolveKanbanColumn({ id: 'cs_1', status: 'unpaid' }, { cs_1: { stage: 'contacted' } })).toBe('contacted')
    expect(resolveKanbanColumn({ id: 'sub_4', status: 'cancelled', crm_stage: 'contacted' })).toBe('contacted')
    // Active paying subscriber stays in subscribed even if stale contacted meta exists
    expect(resolveKanbanColumn({ id: 'sub_2', status: 'subscribed', cancel_at_period_end: false, crm_stage: 'contacted' })).toBe('subscribed')
  })

  it('computes revenue, MRR, and conversion metrics accurately', () => {
    const m = computeCRMMetrics([
      { id: 'cs_1', status: 'unpaid', amount_paid: 0 },
      { id: 'sub_1', status: 'trial_active', amount_paid: 1, recurring_amount: 39.9, billing_interval: 'year' },
      { id: 'sub_2', status: 'subscribed', amount_paid: 9.9, recurring_amount: 9.9, billing_interval: 'month', cancel_at_period_end: false },
      { id: 'sub_3', status: 'subscribed', amount_paid: 39.9, recurring_amount: 39.9, billing_interval: 'year', cancel_at_period_end: true }
    ])
    expect(m.totalRevenue).toBe(50.8)
    expect(m.mrr).toBe(9.9)
    expect(m.activeTrials).toBe(1)
    expect(m.activeSubscribed).toBe(2)
    expect(m.unpaidLeads).toBe(1)
    expect(m.conversionRate).toBe(75)
  })

  it('updates renewal disclosure dynamically for free-day invites and percentage discounts', () => {
    const base = new Date('2026-11-19T12:00:00Z')
    const std = renewalDisclosure('annual', 'pt', base)
    expect(std).toContain('1,00 € hoje por 7 dias')
    expect(std).toContain('39,90 €/ano')

    const ref15 = renewalDisclosure('monthly', 'pt', base, { valid: true, trialDays: 15, discountPct: 0 })
    expect(ref15).toContain('0,00 € hoje por 15 dias')
    expect(ref15).toContain('9,90 €/mês')

    const vip30 = renewalDisclosure('annual', 'pt', base, { valid: true, trialDays: 30, discountPct: 50 })
    expect(vip30).toContain('0,00 € hoje por 30 dias')
    expect(vip30).toContain('19,95 €/ano (−50%)')
  })
})
