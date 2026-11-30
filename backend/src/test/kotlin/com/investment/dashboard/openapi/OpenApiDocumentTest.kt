package com.investment.dashboard.openapi

import com.investment.dashboard.TestcontainersConfiguration
import org.assertj.core.api.Assertions.assertThat
import org.junit.jupiter.api.DisplayName
import org.junit.jupiter.api.MethodOrderer
import org.junit.jupiter.api.Order
import org.junit.jupiter.api.Test
import org.junit.jupiter.api.TestMethodOrder
import org.junit.jupiter.api.condition.EnabledIfSystemProperty
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.context.annotation.Import
import org.springframework.security.test.context.support.WithMockUser
import org.springframework.security.test.web.servlet.setup.SecurityMockMvcConfigurers.springSecurity
import org.springframework.test.web.servlet.get
import org.springframework.test.web.servlet.setup.DefaultMockMvcBuilder
import org.springframework.test.web.servlet.setup.MockMvcBuilders
import org.springframework.web.context.WebApplicationContext
import tools.jackson.core.util.DefaultIndenter
import tools.jackson.core.util.DefaultPrettyPrinter
import tools.jackson.core.util.Separators
import tools.jackson.databind.JsonNode
import tools.jackson.databind.json.JsonMapper
import java.nio.charset.StandardCharsets
import java.nio.file.Files
import java.nio.file.Path

@SpringBootTest(properties = ["springdoc.api-docs.enabled=true"])
@Import(TestcontainersConfiguration::class)
@WithMockUser
@TestMethodOrder(MethodOrderer.OrderAnnotation::class)
class OpenApiDocumentTest {

    @Autowired
    lateinit var context: WebApplicationContext

    @Test
    @Order(1)
    @EnabledIfSystemProperty(named = "openapi.update", matches = "true")
    @DisplayName("갱신 모드에서는 지금 API 문서를 파일로 쓴다")
    fun update_mode_writes_live_document_to_file() {
        val live = fetchLiveDocument()

        Files.createDirectories(DOCUMENT.parent)
        Files.writeString(DOCUMENT, JsonMapper.shared().writer().with(PRINTER).writeValueAsString(live) + "\n")
    }

    @Test
    @DisplayName("커밋한 OpenAPI 문서가 지금 API 와 같다")
    fun committed_document_matches_live_api() {
        val live = fetchLiveDocument()

        assertThat(DOCUMENT).withFailMessage("$DOCUMENT_NAME 이 없다. backend/ 에서 실행: $UPDATE_COMMAND").exists()
        assertThat(JsonMapper.shared().readTree(Files.readString(DOCUMENT)))
            .withFailMessage("$DOCUMENT_NAME 이 지금 API 와 다르다. backend/ 에서 실행: $UPDATE_COMMAND")
            .isEqualTo(live)
    }

    @Test
    @DisplayName("Kotlin non-null 필드는 required 이고 nullable 필드는 아니다")
    fun kotlin_non_null_fields_are_required_and_nullable_fields_are_not() {
        val schemas = fetchLiveDocument().path("components").path("schemas")

        assertThat(schemas.at("/Headline/required").values().map { it.asString() })
            .describedAs("Headline.required")
            .contains("received", "receivedSpendable", "receivedLocked", "nextMonthExpected", "yearTotalExpected")
        assertThat(schemas.at("/HoldingRow/properties").propertyNames())
            .describedAs("HoldingRow.properties")
            .contains("lastPaidDate")
        assertThat(schemas.at("/HoldingRow/required").values().map { it.asString() })
            .describedAs("HoldingRow.required")
            .doesNotContain("lastPaidDate")
    }

    @Test
    @DisplayName("YearMonth 는 문자열로 나간다")
    fun year_month_is_a_string() {
        val month = fetchLiveDocument().at("/components/schemas/PendingDividendView/properties/month")

        assertThat(month.path("type").stringValue(null))
            .describedAs("PendingDividendView.month = %s", month)
            .isEqualTo("string")
    }

    @Test
    @DisplayName("절세 카드의 figures 는 카드 종류별 타입을 가리킨다")
    fun tax_card_figures_point_to_per_kind_types() {
        val document = fetchLiveDocument()
        val pension = document.at("/components/schemas/TaxCardResponse/properties/pension")
        val isa = document.at("/components/schemas/TaxCardResponse/properties/isa")

        assertThat(pension.path(REF)).describedAs("TaxCardResponse.pension 과 isa 의 $REF").isNotEqualTo(isa.path(REF))
        assertThat(document.resolve(pension).at("/properties/figures").findValuesAsString(REF))
            .describedAs("pension 카드의 figures 가 가리키는 스키마")
            .containsExactly("#/components/schemas/PensionFigures")
        assertThat(document.resolve(isa).at("/properties/figures").findValuesAsString(REF))
            .describedAs("isa 카드의 figures 가 가리키는 스키마")
            .containsExactly("#/components/schemas/IsaFigures")
    }

    @Test
    @DisplayName("응답 본문 형식은 application/json 이다")
    fun response_body_media_type_is_application_json() {
        val content = fetchLiveDocument().at("/paths/~1api~1dashboard/get/responses/200/content")

        assertThat(content.propertyNames())
            .describedAs("GET /api/dashboard 200 응답의 content 키")
            .contains("application/json")
            .doesNotContain("*/*")
    }

    @Test
    @DisplayName("로그인 응답은 200 이 AccessTokenResponse, 423 이 LoginLockedError 를 가리킨다")
    fun login_responses_point_to_access_token_and_locked_error() {
        val responses = fetchLiveDocument().at("/paths/~1api~1auth~1login/post/responses")

        assertThat(responses.at("/200/content/application~1json").findValuesAsString(REF))
            .describedAs("POST /api/auth/login 200 응답 스키마")
            .containsExactly("#/components/schemas/AccessTokenResponse")
        assertThat(responses.at("/423/content/application~1json").findValuesAsString(REF))
            .describedAs("POST /api/auth/login 423 응답 스키마")
            .containsExactly("#/components/schemas/LoginLockedError")
    }

    private fun fetchLiveDocument(): JsonNode {
        val mvc = MockMvcBuilders.webAppContextSetup(context).apply<DefaultMockMvcBuilder>(springSecurity()).build()
        val body = mvc.get("/v3/api-docs")
            .andExpect { status { isOk() } }
            .andReturn().response.getContentAsString(StandardCharsets.UTF_8)
        return JsonMapper.shared().readTree(body)
    }

    private fun JsonNode.resolve(reference: JsonNode): JsonNode =
        at(reference.path(REF).stringValue("").removePrefix("#"))

    private companion object {
        const val REF = "\$ref"
        const val DOCUMENT_NAME = "openapi/dashboard-api.json"
        const val UPDATE_COMMAND = "./gradlew test --tests '*OpenApiDocumentTest' -PupdateOpenApi"
        val DOCUMENT: Path = Path.of("..", DOCUMENT_NAME)
        val PRINTER: DefaultPrettyPrinter = DefaultPrettyPrinter(
            Separators.createDefaultInstance()
                .withObjectNameValueSpacing(Separators.Spacing.AFTER)
                .withObjectEmptySeparator("")
                .withArrayEmptySeparator(""),
        )
            .withObjectIndenter(DefaultIndenter("  ", "\n"))
            .withArrayIndenter(DefaultIndenter("  ", "\n"))
    }
}
