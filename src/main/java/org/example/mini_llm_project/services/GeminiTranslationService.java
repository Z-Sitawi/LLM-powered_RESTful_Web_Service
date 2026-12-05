package org.example.mini_llm_project.services;

import com.google.genai.Client;
import com.google.genai.gaos.models.interactions.*;
import com.google.genai.gaos.models.operations.CreateInteractionRequestBody;
import com.google.genai.gaos.models.operations.CreateInteractionResponse;
import io.github.cdimascio.dotenv.Dotenv;

public class GeminiTranslationService {

    private static final Dotenv dotenv = Dotenv.load();
    private static final String GEMINI_API_KEY = dotenv.get("GEMINI_API_KEY");
    private static final String GEMINI_MODEL = "models/gemini-3.5-flash-lite";
    public static final String THINKING_LEVEL = "high";


    private static final Client CLIENT = Client.builder()
            .apiKey(GEMINI_API_KEY)
            .build();

    public static String translate(String text) {
        String inputPrompt = ("Translate the following text into Moroccan Darija.\n" +
                         "\n" +
                         "Requirements:\n" +
                         "- Preserve the original meaning.\n" +
                         "- Use natural and grammatically correct language.\n" +
                         "- Return only the translated text.\n" +
                         "- Do not add explanations.\n" +
                              "- Use Arabic letters.\n" +
                         "\n" +
                         "Text: %s\n").formatted(text);

        CreateModelInteraction.Builder paramsBuilder =
                CreateModelInteraction.builder().model(GEMINI_MODEL);

        paramsBuilder = paramsBuilder.input(InteractionsInput.of(inputPrompt));
        paramsBuilder = paramsBuilder.generationConfig(GenerationConfig.builder()
                .maxOutputTokens(65536)
                .thinkingLevel(ThinkingLevel.of(THINKING_LEVEL))
                .build());


        CreateModelInteraction params = paramsBuilder.build();
        CreateInteractionResponse response =
                CLIENT.interactions.create(CreateInteractionRequestBody.of(params));

        Interaction interaction = response.interaction().orElseThrow(() -> new RuntimeException("No interaction returned"));

        return interaction.outputText().orElse("");
    }
}
