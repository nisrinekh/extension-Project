package org.eclipse.jakarta.hello;

import jakarta.ws.rs.*;
import jakarta.ws.rs.core.*;
import java.io.*;
import java.net.*;
import org.json.*;

@Path("/translator")
@Produces(MediaType.APPLICATION_JSON)
@Consumes(MediaType.APPLICATION_JSON)
public class Ressource {
    
    // CORRECTION: La clé API doit être lue depuis une variable d'environnement
    //private static final String GEMINI_API_KEY = System.getenv("GEMINI_API_KEY");
    private static final String GEMINI_API_KEY = "AIzaSyCgxZ41Ytryx8YVEDAw8jomZt6TDfxVAMs";

    
    // CORRECTION : Utiliser la syntaxe "generateContent" pour Gemini-1.5 Flash
    private static final String GEMINI_API_URL_BASE =
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=";
    
    @POST
    @Path("/translate")
    public jakarta.ws.rs.core.Response translate(Request request) {
        try {
            // Vérifier si la clé API est configurée
            if (GEMINI_API_KEY == null || GEMINI_API_KEY.isEmpty()) {
                return jakarta.ws.rs.core.Response.status(jakarta.ws.rs.core.Response.Status.INTERNAL_SERVER_ERROR)
                    .entity("{\"error\":\"GEMINI_API_KEY is not configured on the server.\"}")
                    .build();
            }

            if (request.getText() == null || request.getText().trim().isEmpty()) {
                return jakarta.ws.rs.core.Response.status(jakarta.ws.rs.core.Response.Status.BAD_REQUEST)
                    .entity("{\"error\":\"Text is required\"}")
                    .build();
            }
            
            String translatedText = callGeminiAPI(request.getText());
            
            Response response = new Response(
                request.getText(), 
                translatedText, 
                "en", 
                "darija"
            );
            
            return jakarta.ws.rs.core.Response.ok(response).build();
            
        } catch (Exception e) {
            e.printStackTrace();
            String errorMessage = "Translation failed: " + e.getMessage();
            return jakarta.ws.rs.core.Response.status(jakarta.ws.rs.core.Response.Status.INTERNAL_SERVER_ERROR)
                .entity("{\"error\":\"" + errorMessage.replace("\"", "'").replace("\n", " ") + "\"}")
                .build();
        }
    }
    
    @GET
    @Path("/translate")
    public jakarta.ws.rs.core.Response translateGet(@QueryParam("text") String text) {
        if (text == null || text.trim().isEmpty()) {
            return jakarta.ws.rs.core.Response.status(jakarta.ws.rs.core.Response.Status.BAD_REQUEST)
                .entity("{\"error\":\"Text parameter is required\"}")
                .build();
        }
        
        Request request = new Request(text);
        return translate(request); 
    }
    
    private String callGeminiAPI(String text) throws IOException {
        
        URL url = new URL(GEMINI_API_URL_BASE + GEMINI_API_KEY);
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setRequestMethod("POST");
        conn.setRequestProperty("Content-Type", "application/json");
        conn.setDoOutput(true);
        
        String prompt = "Translate the following English text to Moroccan Darija (Moroccan Arabic dialect). " +
                       "Provide only the translation without any explanations or additional text.\n\n" +
                       "English: " + text + "\n\nDarija:";
        
        JSONObject requestBody = new JSONObject();
        JSONArray contents = new JSONArray();
        JSONObject content = new JSONObject();
        JSONArray parts = new JSONArray();
        JSONObject part = new JSONObject();
        
        part.put("text", prompt);
        parts.put(part);
        content.put("parts", parts);
        contents.put(content);
        requestBody.put("contents", contents);
        
        try (OutputStream os = conn.getOutputStream()) {
            byte[] input = requestBody.toString().getBytes("utf-8");
            os.write(input, 0, input.length);
        }
        
        int responseCode = conn.getResponseCode();
        InputStream inputStream = (responseCode >= 400) ? conn.getErrorStream() : conn.getInputStream();
        
        if (inputStream == null) {
             throw new IOException("API request failed. Code: " + responseCode + ". No response body available.");
        }
        
        StringBuilder response = new StringBuilder();
        try (BufferedReader br = new BufferedReader(new InputStreamReader(inputStream, "utf-8"))) {
            String line;
            while ((line = br.readLine()) != null) {
                response.append(line.trim());
            }
        }
        
        if (responseCode != 200) {
            throw new IOException("API request failed. HTTP Code: " + responseCode + ". Response: " + response.toString());
        }
        
        JSONObject jsonResponse = new JSONObject(response.toString());
        
        if (!jsonResponse.has("candidates") || jsonResponse.getJSONArray("candidates").length() == 0) {
             throw new IOException("Gemini response is empty or invalid. JSON: " + response.toString());
        }

        String translation = jsonResponse
            .getJSONArray("candidates")
            .getJSONObject(0)
            .getJSONObject("content")
            .getJSONArray("parts")
            .getJSONObject(0)
            .getString("text")
            .trim();
        
        return translation;
    }
    
    @GET
    @Path("/health")
    @Produces(MediaType.TEXT_PLAIN)
    public jakarta.ws.rs.core.Response health() {
        return jakarta.ws.rs.core.Response.ok("Translator service is running").build();
    }
}