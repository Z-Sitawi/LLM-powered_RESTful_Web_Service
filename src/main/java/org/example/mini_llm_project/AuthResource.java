package org.example.mini_llm_project;

import jakarta.annotation.security.RolesAllowed;
import jakarta.ws.rs.GET;
import jakarta.ws.rs.Path;
import jakarta.ws.rs.Produces;
import jakarta.ws.rs.core.Context;
import jakarta.ws.rs.core.MediaType;
import jakarta.ws.rs.core.Response;
import jakarta.ws.rs.core.SecurityContext;

import java.security.Principal;
import java.util.Map;

@Path("/auth")
@Produces(MediaType.APPLICATION_JSON)
public class AuthResource {

    @Context
    private SecurityContext securityContext;

    @GET
    @Path("/me")
    @RolesAllowed({"user", "admin", "boss"})
    public Response getCurrentUser() {

        Principal principal =
                securityContext.getUserPrincipal();

        return Response.ok(Map.of(
                "username", principal.getName(),
                "admin", securityContext.isUserInRole("admin")
        )).build();
    }
}
