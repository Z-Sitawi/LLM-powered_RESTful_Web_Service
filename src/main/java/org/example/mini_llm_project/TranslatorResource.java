package org.example.mini_llm_project;

import jakarta.annotation.security.PermitAll;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.QueryParam;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import org.example.mini_llm_project.services.GeminiTranslationService;

import java.util.HashMap;

@Path("/translator")
public class TranslatorResource {

    @GET
    @Path("/translate")
    @PermitAll
    @Produces(MediaType.APPLICATION_JSON)
    public Response translate(@QueryParam("text") String text) {

        try {
            HashMap<String, String> translation = new HashMap<>();
            translation.put("output", GeminiTranslationService.translate(text));
            return Response.ok(translation).build();
        } catch (Exception e) {
            return Response.status(Response.Status.INTERNAL_SERVER_ERROR).entity("Error during translation").build();
        }
    }
}
