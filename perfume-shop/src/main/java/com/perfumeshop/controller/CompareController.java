package com.perfumeshop.controller;

import com.perfumeshop.entity.Product;
import com.perfumeshop.repository.ProductRepository;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.util.ArrayList;
import java.util.List;

@Controller
@RequestMapping("/compare")
public class CompareController {

    @Autowired
    private ProductRepository productRepository;

    private static final String SESSION_KEY = "compareList";
    private static final int MAX_COMPARE = 4;

    @PostMapping("/add")
    public String add(@RequestParam Long productId,
                      HttpSession session,
                      RedirectAttributes ra) {
        List<Long> list = getList(session);
        if (!list.contains(productId)) {
            if (list.size() >= MAX_COMPARE) {
                ra.addFlashAttribute("compareError", "Chỉ có thể so sánh tối đa " + MAX_COMPARE + " sản phẩm!");
            } else {
                productRepository.findById(productId).ifPresent(p -> {
                    list.add(productId);
                    session.setAttribute(SESSION_KEY, list);
                    ra.addFlashAttribute("compareSuccess", "Đã thêm \"" + p.getName() + "\" vào danh sách so sánh");
                });
            }
        } else {
            ra.addFlashAttribute("compareInfo", "Sản phẩm đã có trong danh sách so sánh");
        }
        return "redirect:/compare";
    }

    @GetMapping("/remove")
    public String remove(@RequestParam Long productId, HttpSession session) {
        List<Long> list = getList(session);
        list.remove(productId);
        session.setAttribute(SESSION_KEY, list);
        return "redirect:/compare";
    }

    @GetMapping("/clear")
    public String clear(HttpSession session) {
        session.removeAttribute(SESSION_KEY);
        return "redirect:/products";
    }

    @GetMapping
    public String compare(HttpSession session, Model model) {
        List<Long> ids = getList(session);
        List<Product> products = new ArrayList<>();
        for (Long id : ids) {
            productRepository.findById(id).ifPresent(products::add);
        }
        model.addAttribute("compareProducts", products);
        model.addAttribute("compareCount", products.size());
        model.addAttribute("compareIds", ids);
        return "product/compare";
    }

    @SuppressWarnings("unchecked")
    private List<Long> getList(HttpSession session) {
        Object obj = session.getAttribute(SESSION_KEY);
        if (obj instanceof List) {
            return (List<Long>) obj;
        }
        List<Long> list = new ArrayList<>();
        session.setAttribute(SESSION_KEY, list);
        return list;
    }
}
