package com.investment.dashboard.manual

import com.investment.dashboard.account.AccountRepository
import com.investment.dashboard.account.requireAccount
import com.investment.dashboard.dashboard.KrwConverter
import com.investment.dashboard.dividend.DividendBasisReader
import com.investment.dashboard.holding.HoldingRepository
import com.investment.dashboard.ledger.LedgerEntryRepository
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Clock
import java.time.LocalDate

@Service
class PendingDividendService(
    private val accountRepository: AccountRepository,
    private val holdingRepository: HoldingRepository,
    private val ledgerEntryRepository: LedgerEntryRepository,
    private val basisReader: DividendBasisReader,
    private val krwConverter: KrwConverter,
    private val clock: Clock,
) {

    @Transactional(readOnly = true)
    fun pendingDividends(accountId: Long): List<PendingDividendView> {
        val account = accountRepository.requireAccount(accountId)
        val holdings = holdingRepository.findByAccountId(accountId)
        val pending = PendingDividends.of(
            kind = account.kind,
            holdings = holdings,
            basis = basisReader.forAccount(accountId, holdings.map { it.symbol }.toSet()),
            entries = ledgerEntryRepository.findByAccountIdOrderBySettlementDateAsc(accountId),
            today = LocalDate.now(clock),
        )
        return pending.map { PendingDividendView(it.symbol, it.month, krwConverter.forecast(it).gross, it.payDate) }
    }
}
