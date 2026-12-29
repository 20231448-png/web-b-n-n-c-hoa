package com.perfumeshop.config;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.servlet.NoHandlerFoundException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/**
 * Global exception handler - catches unhandled exceptions and shows friendly error pages.
 */
@ControllerAdvice
@Slf4j
public class GlobalExceptionHandler {

    /**
     * Silently return 404 for missing static resources (images, CSS, JS, favicon, etc.)
     * Do NOT redirect to error page — just send 404 response.
     */
    @ExceptionHandler(NoResourceFoundException.class)
    @ResponseStatus(HttpStatus.NOT_FOUND)
    public void handleNoResource(NoResourceFoundException ex,
                                 HttpServletResponse response) throws Exception {
        // Log chỉ ở DEBUG level, không log stacktrace
        log.debug("Static resource not found: {}", ex.getMessage());
        response.sendError(HttpStatus.NOT_FOUND.value());
    }

    @ExceptionHandler(NoHandlerFoundException.class)
    public String handleNotFound(NoHandlerFoundException ex, Model model) {
        log.warn("404 Not Found: {}", ex.getRequestURL());
        model.addAttribute("errorMsg", "Trang không tồn tại: " + ex.getRequestURL());
        return "error/404";
    }

    @ExceptionHandler(RuntimeException.class)
    public String handleRuntime(RuntimeException ex, Model model, HttpServletRequest req) {
        // Bỏ qua NoResourceFoundException được wrap trong RuntimeException
        if (ex.getCause() instanceof NoResourceFoundException) {
            log.debug("Wrapped NoResourceFoundException ignored");
            return null;
        }
        log.error("Runtime error at {}: {}", req.getRequestURI(), ex.getMessage(), ex);
        model.addAttribute("errorMsg", ex.getMessage());
        return "error/500";
    }

    @ExceptionHandler(Exception.class)
    public String handleGeneral(Exception ex, Model model, HttpServletRequest req) {
        // Bỏ qua NoResourceFoundException
        if (ex instanceof NoResourceFoundException || ex.getCause() instanceof NoResourceFoundException) {
            log.debug("NoResourceFoundException ignored at handler level");
            return null;
        }
        log.error("Unexpected error at {}: {}", req.getRequestURI(), ex.getMessage(), ex);
        model.addAttribute("errorMsg", "Đã xảy ra lỗi. Vui lòng thử lại.");
        return "error/500";
    }
}
