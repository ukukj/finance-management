package com.investment.dashboard.sync

import com.investment.dashboard.toss.TossAccount
import com.investment.dashboard.toss.TossApi
import com.investment.dashboard.toss.TossDailyClose
import com.investment.dashboard.toss.TossHolding
import com.investment.dashboard.toss.TossMarketApi
import com.investment.dashboard.toss.TossStock
import com.investment.dashboard.toss.TossTransaction
import java.math.BigDecimal
import java.time.LocalDate

class FakeTossApi :
    TossApi,
    TossMarketApi {

    var calls = 0
        private set

    private var accounts = emptyList<TossAccount>()
    private var holdings = emptyList<TossHolding>()
    private var transactions = emptyList<TossTransaction>()
    private var usdKrwRate = BigDecimal.ZERO
    private var accountsFailure: RuntimeException? = null
    private var transactionsFailure: RuntimeException? = null
    private var onCall: () -> Unit = {}
    private val stocks = mutableMapOf<String, TossStock>()
    private val dailyCloses = mutableMapOf<String, List<TossDailyClose>>()
    private val dailyClosesFailures = mutableMapOf<String, RuntimeException>()
    private val dailyClosesRequests = mutableListOf<Pair<String, LocalDate>>()

    init {
        reset()
    }

    fun reset() {
        calls = 0
        accounts = listOf(TossAccount("00000000000", 1L, "BROKERAGE"))
        holdings = emptyList()
        transactions = emptyList()
        usdKrwRate = BigDecimal("1300")
        accountsFailure = null
        transactionsFailure = null
        onCall = {}
        stocks.clear()
        dailyCloses.clear()
        dailyClosesFailures.clear()
        dailyClosesRequests.clear()
    }

    fun givenAccounts(accounts: List<TossAccount>) {
        this.accounts = accounts
    }

    fun givenHoldings(holdings: List<TossHolding>) {
        this.holdings = holdings
    }

    fun givenTransactions(transactions: List<TossTransaction>) {
        this.transactions = transactions
    }

    fun givenUsdKrwRate(rate: BigDecimal) {
        usdKrwRate = rate
    }

    fun failOnAccounts(error: RuntimeException) {
        accountsFailure = error
    }

    fun failOnTransactions(error: RuntimeException) {
        transactionsFailure = error
    }

    fun onEachCall(action: () -> Unit) {
        onCall = action
    }

    override fun accounts(): List<TossAccount> {
        calls++
        onCall()
        accountsFailure?.let { throw it }
        return accounts
    }

    override fun holdings(accountSeq: Long): List<TossHolding> {
        calls++
        onCall()
        return holdings
    }

    override fun allTransactions(accountSeq: Long): List<TossTransaction> {
        calls++
        onCall()
        transactionsFailure?.let { throw it }
        return transactions
    }

    override fun usdKrwRate(): BigDecimal {
        calls++
        onCall()
        return usdKrwRate
    }

    fun givenStock(stock: TossStock) {
        stocks[stock.symbol] = stock
    }

    fun givenDailyCloses(symbol: String, closes: List<TossDailyClose>) {
        dailyCloses[symbol] = closes
    }

    fun failOnDailyCloses(symbol: String, error: RuntimeException) {
        dailyClosesFailures[symbol] = error
    }

    fun dailyClosesRequests(): List<Pair<String, LocalDate>> = dailyClosesRequests.toList()

    override fun stock(symbol: String): TossStock? {
        calls++
        onCall()
        return stocks[symbol]
    }

    override fun dailyCloses(symbol: String, since: LocalDate): List<TossDailyClose> {
        calls++
        onCall()
        dailyClosesRequests += symbol to since
        dailyClosesFailures[symbol]?.let { throw it }
        return dailyCloses[symbol].orEmpty().filterNot { it.date.isBefore(since) }.sortedBy { it.date }
    }
}
