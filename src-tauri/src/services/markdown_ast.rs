use pulldown_cmark::{CodeBlockKind, Event, Options, Parser, Tag, TagEnd};

use crate::models::release::{MarkdownBlock, MarkdownInline};

fn sanitize_https_href(raw: &str) -> Option<String> {
    let trimmed = raw.trim();
    if trimmed.starts_with("https://")
        && trimmed.len() <= 2048
        && !trimmed.chars().any(|c| c.is_control() || c.is_whitespace())
    {
        Some(trimmed.to_string())
    } else {
        None
    }
}

/// Parses untrusted GitHub release notes Markdown into a safe, typed AST.
/// Raw HTML blocks/inline HTML and non-HTTPS links (e.g. `javascript:`) are dropped or rendered as plain text.
pub fn parse_markdown_safe(input: &str) -> Vec<MarkdownBlock> {
    let capped = if input.len() > 64 * 1024 {
        &input[..64 * 1024]
    } else {
        input
    };
    let parser = Parser::new_ext(capped, Options::ENABLE_STRIKETHROUGH);

    let mut blocks: Vec<MarkdownBlock> = Vec::new();
    let mut current_inlines: Vec<MarkdownInline> = Vec::new();
    let mut current_list_items: Vec<Vec<MarkdownInline>> = Vec::new();
    let mut in_heading: Option<u8> = None;
    let mut in_paragraph = false;
    let mut in_list: Option<bool> = None;
    let mut in_list_item = false;
    let mut in_quote = false;
    let mut in_code_block: Option<(Option<String>, String)> = None;
    let mut strong_depth: usize = 0;
    let mut emphasis_depth: usize = 0;
    let mut link_href: Option<Option<String>> = None;

    for event in parser {
        match event {
            Event::Start(Tag::Heading { level, .. }) => {
                current_inlines.clear();
                in_heading = Some(level as u8);
            }
            Event::End(TagEnd::Heading(_)) => {
                if let Some(level) = in_heading.take()
                    && !current_inlines.is_empty()
                {
                    blocks.push(MarkdownBlock::Heading {
                        level,
                        inlines: std::mem::take(&mut current_inlines),
                    });
                }
            }
            Event::Start(Tag::Paragraph) => {
                if !in_list_item {
                    current_inlines.clear();
                    in_paragraph = true;
                }
            }
            Event::End(TagEnd::Paragraph) => {
                if in_paragraph {
                    in_paragraph = false;
                    if !current_inlines.is_empty() {
                        if in_quote {
                            blocks.push(MarkdownBlock::Quote {
                                inlines: std::mem::take(&mut current_inlines),
                            });
                        } else {
                            blocks.push(MarkdownBlock::Paragraph {
                                inlines: std::mem::take(&mut current_inlines),
                            });
                        }
                    }
                }
            }
            Event::Start(Tag::BlockQuote(_)) => {
                in_quote = true;
            }
            Event::End(TagEnd::BlockQuote(_)) => {
                in_quote = false;
            }
            Event::Start(Tag::List(first_num)) => {
                in_list = Some(first_num.is_some());
                current_list_items.clear();
            }
            Event::End(TagEnd::List(_)) => {
                if let Some(ordered) = in_list.take()
                    && !current_list_items.is_empty()
                {
                    blocks.push(MarkdownBlock::List {
                        ordered,
                        items: std::mem::take(&mut current_list_items),
                    });
                }
            }
            Event::Start(Tag::Item) => {
                in_list_item = true;
                current_inlines.clear();
            }
            Event::End(TagEnd::Item) => {
                in_list_item = false;
                if !current_inlines.is_empty() {
                    current_list_items.push(std::mem::take(&mut current_inlines));
                }
            }
            Event::Start(Tag::CodeBlock(kind)) => {
                let lang = match kind {
                    CodeBlockKind::Fenced(l) if !l.trim().is_empty() => Some(l.trim().to_string()),
                    _ => None,
                };
                in_code_block = Some((lang, String::new()));
            }
            Event::End(TagEnd::CodeBlock) => {
                if let Some((language, code)) = in_code_block.take() {
                    blocks.push(MarkdownBlock::CodeBlock { language, code });
                }
            }
            Event::Start(Tag::Strong) => strong_depth += 1,
            Event::End(TagEnd::Strong) => strong_depth = strong_depth.saturating_sub(1),
            Event::Start(Tag::Emphasis) => emphasis_depth += 1,
            Event::End(TagEnd::Emphasis) => emphasis_depth = emphasis_depth.saturating_sub(1),
            Event::Start(Tag::Link { dest_url, .. }) => {
                link_href = Some(sanitize_https_href(&dest_url));
            }
            Event::End(TagEnd::Link) => {
                link_href = None;
            }
            Event::Code(code) => {
                current_inlines.push(MarkdownInline::Code {
                    code: code.into_string(),
                });
            }
            Event::Text(text) => {
                if let Some((_, ref mut buf)) = in_code_block {
                    buf.push_str(&text);
                } else {
                    let s = text.into_string();
                    if let Some(Some(ref href)) = link_href {
                        current_inlines.push(MarkdownInline::Link {
                            text: s,
                            href: href.clone(),
                        });
                    } else if strong_depth > 0 {
                        current_inlines.push(MarkdownInline::Strong { text: s });
                    } else if emphasis_depth > 0 {
                        current_inlines.push(MarkdownInline::Emphasis { text: s });
                    } else {
                        current_inlines.push(MarkdownInline::Text { text: s });
                    }
                }
            }
            Event::SoftBreak | Event::HardBreak => {
                if let Some((_, ref mut buf)) = in_code_block {
                    buf.push('\n');
                } else {
                    current_inlines.push(MarkdownInline::Text {
                        text: " ".to_string(),
                    });
                }
            }
            // Deliberately drop all raw HTML (Html / InlineHtml) for zero XSS risk.
            Event::Html(_)
            | Event::InlineHtml(_)
            | Event::Rule
            | Event::FootnoteReference(_)
            | Event::TaskListMarker(_)
            | Event::InlineMath(_)
            | Event::DisplayMath(_)
            | Event::Start(_)
            | Event::End(_) => {}
        }
    }

    blocks
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_headings_lists_code_and_drops_raw_html_and_javascript_links() {
        let md = r#"
## What's New

<script>alert('xss')</script>
<img src=x onerror=alert(1)>

- Added **fast search** and `SHA256SUMS.txt`
- Safe [release link](https://github.com/krocon/editlicious)
- Evil [click me](javascript:alert(1))
"#;
        let blocks = parse_markdown_safe(md);
        assert!(
            blocks
                .iter()
                .any(|b| matches!(b, MarkdownBlock::Heading { level: 2, .. }))
        );

        let serialized = serde_json::to_string(&blocks).unwrap_or_default();
        assert!(!serialized.contains("<script>"));
        assert!(!serialized.contains("onerror"));
        assert!(!serialized.contains("javascript:"));
        assert!(serialized.contains("https://github.com/krocon/editlicious"));
    }
}
