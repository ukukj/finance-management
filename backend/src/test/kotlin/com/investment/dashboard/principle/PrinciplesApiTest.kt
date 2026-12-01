package com.investment.dashboard.principle

import com.investment.dashboard.TestcontainersConfiguration
import com.investment.dashboard.support.MutableClock
import com.investment.dashboard.support.TestClockConfiguration
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.DisplayName
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.context.annotation.Import
import org.springframework.http.MediaType
import org.springframework.security.test.context.support.WithMockUser
import org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.json.JsonCompareMode
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActionsDsl
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.put
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import java.time.Duration
import java.time.OffsetDateTime

@SpringBootTest
@Import(TestcontainersConfiguration::class, TestClockConfiguration::class)
@WithMockUser
class PrinciplesApiTest {

    @Autowired
    lateinit var context: WebApplicationContext

    @Autowired
    lateinit var clock: MutableClock

    @Autowired
    lateinit var repository: InvestmentPrinciplesRepository

    private lateinit var mvc: MockMvc

    @BeforeEach
    fun reset() {
        repository.deleteAllInBatch()
        clock.set(OffsetDateTime.parse("2026-12-02T10:00+09:00").toInstant())
        mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
    }

    @Test
    @DisplayName("저장한 원칙이 없으면 GET 은 빈 본문과 null 갱신 시각을 준다")
    fun get_without_saved_principles_is_empty() {
        mvc.get("/api/principles").andExpect {
            status { isOk() }
            content { json("""{"content":"","updatedAt":null}""", JsonCompareMode.STRICT) }
        }
    }

    @Test
    @DisplayName("PUT 한 원칙은 줄바꿈 그대로 저장되고 GET 이 갱신 시각과 함께 준다")
    fun put_saves_principles_and_get_returns_them() {
        put("""{"content":"1. 절세 체감\n2. 분산"}""").andExpect { status { isOk() } }

        mvc.get("/api/principles").andExpect {
            status { isOk() }
            content {
                json(
                    """{"content":"1. 절세 체감\n2. 분산","updatedAt":"2026-12-02T10:00:00+09:00"}""",
                    JsonCompareMode.STRICT,
                )
            }
        }
    }

    @Test
    @DisplayName("다시 PUT 하면 한 행을 새 본문과 갱신 시각으로 덮어쓴다")
    fun second_put_overwrites_single_row() {
        put("""{"content":"처음 원칙"}""").andExpect { status { isOk() } }
        clock.advance(Duration.ofDays(1))

        put("""{"content":"고친 원칙"}""").andExpect {
            status { isOk() }
            content {
                json("""{"content":"고친 원칙","updatedAt":"2026-12-03T10:00:00+09:00"}""", JsonCompareMode.STRICT)
            }
        }

        assertThat(repository.count()).isEqualTo(1)
    }

    @Test
    @DisplayName("본문이 5000자를 넘으면 400 이고 content 필드 오류다")
    fun put_over_five_thousand_characters_is_rejected() {
        put("""{"content":"${"가".repeat(5001)}"}""").andExpect {
            status { isBadRequest() }
            jsonPath("$.fields.content") { exists() }
        }

        mvc.get("/api/principles").andExpect {
            content { json("""{"content":"","updatedAt":null}""", JsonCompareMode.STRICT) }
        }
    }

    private fun put(body: String): ResultActionsDsl = mvc.put("/api/principles") {
        with(csrf())
        contentType = MediaType.APPLICATION_JSON
        content = body
    }
}
