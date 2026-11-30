package com.investment.dashboard.manual

import jakarta.validation.constraints.Max
import jakarta.validation.constraints.Min
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController

@RestController
class AccountReadController(private val accountReadService: AccountReadService) {

    @GetMapping("/api/accounts/{id}/holdings")
    fun holdings(@PathVariable id: Long): List<HoldingView> = accountReadService.holdings(id)

    @GetMapping("/api/accounts/{id}/ledger-entries")
    fun manualEntries(
        @PathVariable id: Long,
        @RequestParam(defaultValue = "20") @Min(value = 1) @Max(value = 200) limit: Int,
    ): List<ManualLedgerEntryView> = accountReadService.manualEntries(id, limit)
}
