package org.eclipse.jakarta.hello;

public class Request {
    private String text;
    
    public Request() {
    }
    
    public Request(String text) {
        this.text = text;
    }
    
    public String getText() {
        return text;
    }
    
    public void setText(String text) {
        this.text = text;
    }
}