package com.perfumeshop.controller;

import com.perfumeshop.dto.RegisterRequest;
import com.perfumeshop.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

@Controller
@RequiredArgsConstructor
public class AuthController {

    private final UserService userService;

    @GetMapping("/login")
    public String loginPage(@RequestParam(required = false) String error,
                             @RequestParam(required = false) String logout,
                             Model model) {
        if (error != null) model.addAttribute("errorMsg", "Tên đăng nhập hoặc mật khẩu không đúng");
        if (logout != null) model.addAttribute("logoutMsg", "Bạn đã đăng xuất thành công");
        return "auth/login";
    }

    @GetMapping("/register")
    public String registerPage(Model model) {
        model.addAttribute("registerRequest", new RegisterRequest());
        return "auth/register";
    }

    @PostMapping("/register")
    public String register(@Valid @ModelAttribute("registerRequest") RegisterRequest req,
                           BindingResult result,
                           RedirectAttributes redirectAttributes,
                           Model model) {
        if (result.hasErrors()) {
            return "auth/register";
        }
        if (!req.isPasswordMatch()) {
            model.addAttribute("errorMsg", "Mật khẩu xác nhận không khớp");
            return "auth/register";
        }
        try {
            userService.register(req);
            redirectAttributes.addFlashAttribute("successMsg",
                    "Đăng ký thành công! Hãy đăng nhập để tiếp tục.");
            return "redirect:/login";
        } catch (IllegalArgumentException e) {
            model.addAttribute("errorMsg", e.getMessage());
            return "auth/register";
        }
    }
}
