package com.investment.dashboard.manual

import com.investment.dashboard.TestcontainersConfiguration
import com.investment.dashboard.ledger.LedgerEntry
import com.investment.dashboard.ledger.LedgerEntryType
import com.investment.dashboard.ledger.LedgerSource
import com.investment.dashboard.support.ManualApiTestSupport
import com.investment.dashboard.support.TestClockConfiguration
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.DisplayName
import org.junit.jupiter.api.Test
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.context.annotation.Import
import org.springframework.data.repository.findByIdOrNull
import org.springframework.security.test.context.support.WithMockUser
import org.springframework.test.json.JsonCompareMode
import org.springframework.test.web.servlet.get
import java.math.BigDecimal
import java.time.LocalDate

@SpringBootTest
@Import(TestcontainersConfiguration::class, TestClockConfiguration::class)
@WithMockUser
class AccountReadApiTest : ManualApiTestSupport() {

    @Test
    @DisplayName("계좌별 보유 종목은 수량과 배당 정보를 함께 준다")
    fun holdings_include_quantity_and_dividend_profile() {
        val isaId = createIsa()
        putHolding(isaId, "458730", "200")
        putProfile(isaId, "458730", "150", listOf(1, 4, 7, 10))

        mvc.get("/api/accounts/$isaId/holdings").andExpect {
            status { isOk() }
            content {
                json(
                    """[{"symbol":"458730","name":"테스트 ETF","quantity":200,"currency":"KRW",
                        |"profile":{"perShare":150,"currency":"KRW","payMonths":[1,4,7,10],"source":"MANUAL"}}]
                    """.trimMargin(),
                    JsonCompareMode.STRICT,
                )
            }
        }
    }

    @Test
    @DisplayName("배당 정보가 없는 종목은 profile 이 null 이다")
    fun holding_without_dividend_profile_has_null_profile() {
        val isaId = createIsa()
        putHolding(isaId, "458730", "200")
        putHolding(isaId, "069500", "100")
        putProfile(isaId, "069500", "300", listOf(4))

        mvc.get("/api/accounts/$isaId/holdings").andExpect {
            status { isOk() }
            jsonPath("$[?(@.symbol == '458730')].profile") { value(null) }
        }
    }

    @Test
    @DisplayName("보유 종목은 종목 코드 오름차순이다")
    fun holdings_are_sorted_by_symbol() {
        val isaId = createIsa()
        putHolding(isaId, "458730", "200")
        putHolding(isaId, "069500", "100")

        mvc.get("/api/accounts/$isaId/holdings").andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
            jsonPath("$[0].symbol") { value("069500") }
            jsonPath("$[1].symbol") { value("458730") }
        }
    }

    @Test
    @DisplayName("토스 계좌의 보유 종목도 준다")
    fun toss_account_holdings_are_listed() {
        val tossId = createTossAccount()
        holdingRepository.save(usdHolding(tossId, "SCHD"))

        mvc.get("/api/accounts/$tossId/holdings").andExpect {
            status { isOk() }
            content {
                json(
                    """[{"symbol":"SCHD","name":"테스트 미국 ETF","quantity":100,"currency":"USD","profile":null}]""",
                    JsonCompareMode.STRICT,
                )
            }
        }
    }

    @Test
    @DisplayName("없는 계좌의 보유 종목은 404 NOT_FOUND 다")
    fun holdings_of_unknown_account_is_404() {
        mvc.get("/api/accounts/999999/holdings").andExpect {
            status { isNotFound() }
            jsonPath("$.code") { value("NOT_FOUND") }
            jsonPath("$.message") { value("계좌 없음: 999999") }
        }
    }

    @Test
    @DisplayName("수동 기록은 최신 결제일부터 준다")
    fun manual_entries_are_sorted_by_latest_settlement_date() {
        val isaId = createIsa()
        val dividendId = postDividend(isaId, "458730", "2026-11-03", "30000")
        val depositId = postDeposit(isaId, "2026-10-01", "100000")

        mvc.get("/api/accounts/$isaId/ledger-entries").andExpect {
            status { isOk() }
            content {
                json(
                    """[{"id":$dividendId,"type":"DIVIDEND","symbol":"458730","date":"2026-11-03","amount":30000,
                        |"memo":null},
                        |{"id":$depositId,"type":"DEPOSIT","symbol":null,"date":"2026-10-01","amount":100000,
                        |"memo":null}]
                    """.trimMargin(),
                    JsonCompareMode.STRICT,
                )
            }
        }
    }

    @Test
    @DisplayName("결제일이 같으면 결제일을 고친 기록이 있어도 나중에 넣은 것부터 준다")
    fun manual_entries_on_same_date_are_sorted_by_latest_id_even_after_date_edit() {
        val isaId = createIsa()
        val depositId = postDeposit(isaId, "2026-11-02", "100000")
        val dividendId = postDividend(isaId, "458730", "2026-11-03", "30000")
        val deposit = ledgerRepository.findByIdOrNull(depositId)!!
        deposit.settlementDate = LocalDate.parse("2026-11-03")
        ledgerRepository.save(deposit)

        mvc.get("/api/accounts/$isaId/ledger-entries").andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
            jsonPath("$[0].id") { value(dividendId) }
            jsonPath("$[1].id") { value(depositId) }
        }
    }

    @Test
    @DisplayName("limit 만큼 최신 기록만 준다")
    fun manual_entries_are_limited_to_latest() {
        val isaId = createIsa()
        postDeposit(isaId, "2026-09-01", "50000")
        val depositId = postDeposit(isaId, "2026-10-01", "100000")
        val dividendId = postDividend(isaId, "458730", "2026-11-03", "30000")

        mvc.get("/api/accounts/$isaId/ledger-entries?limit=2").andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(2) }
            jsonPath("$[0].id") { value(dividendId) }
            jsonPath("$[1].id") { value(depositId) }
        }
    }

    @Test
    @DisplayName("수동 배당·납입이 아닌 원장 행은 수동 기록에 나오지 않는다")
    fun non_manual_or_non_dividend_deposit_rows_are_excluded() {
        val isaId = createIsa()
        val depositId = postDeposit(isaId, "2026-10-01", "100000")
        val buy = LedgerEntry(isaId, LedgerEntryType.BUY, "KRW", LocalDate.parse("2026-11-02"), LedgerSource.MANUAL)
        buy.symbol = "458730"
        buy.quantity = BigDecimal("10")
        buy.amount = BigDecimal("100000")
        ledgerRepository.save(buy)
        val tossDividend =
            LedgerEntry(isaId, LedgerEntryType.DIVIDEND, "KRW", LocalDate.parse("2026-11-03"), LedgerSource.TOSS)
        tossDividend.symbol = "458730"
        tossDividend.amount = BigDecimal("30000")
        tossDividend.netAmount = BigDecimal("30000")
        ledgerRepository.save(tossDividend)

        mvc.get("/api/accounts/$isaId/ledger-entries").andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].id") { value(depositId) }
        }
    }

    @Test
    @DisplayName("수동 기록 금액의 원 미만은 반올림한다")
    fun manual_entry_amount_is_rounded_half_up_to_won() {
        val isaId = createIsa()
        postDividend(isaId, "458730", "2026-11-03", "30000.5")

        mvc.get("/api/accounts/$isaId/ledger-entries").andExpect {
            status { isOk() }
            jsonPath("$.length()") { value(1) }
            jsonPath("$[0].amount") { value(30001) }
        }
    }

    @Test
    @DisplayName("limit 이 1~200 밖이면 400 INVALID_REQUEST 이고 fields 에 limit 이 있다")
    fun limit_below_range_is_400_with_limit_field() {
        val isaId = createIsa()

        val result = mvc.get("/api/accounts/$isaId/ledger-entries?limit=0").andExpect {
            status { isBadRequest() }
            jsonPath("$.code") { value("INVALID_REQUEST") }
        }.andReturn()

        assertThat(fieldKeysOf(result)).containsExactly("limit")
    }

    @Test
    @DisplayName("limit 이 200 을 넘으면 400 INVALID_REQUEST 이고 fields 에 limit 이 있다")
    fun limit_above_range_is_400_with_limit_field() {
        val isaId = createIsa()

        val result = mvc.get("/api/accounts/$isaId/ledger-entries?limit=201").andExpect {
            status { isBadRequest() }
            jsonPath("$.code") { value("INVALID_REQUEST") }
        }.andReturn()

        assertThat(fieldKeysOf(result)).containsExactly("limit")
    }

    @Test
    @DisplayName("없는 계좌의 수동 기록은 404 NOT_FOUND 다")
    fun manual_entries_of_unknown_account_is_404() {
        mvc.get("/api/accounts/999999/ledger-entries").andExpect {
            status { isNotFound() }
            jsonPath("$.code") { value("NOT_FOUND") }
            jsonPath("$.message") { value("계좌 없음: 999999") }
        }
    }
}
