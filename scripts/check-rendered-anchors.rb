require "json"
require "kramdown"
require "kramdown-parser-gfm"
require "set"

ROOT = File.expand_path("..", __dir__)
SEARCH_INDEX = JSON.parse(File.read(File.join(ROOT, "assets/search-index.json")))

def markdown_files
  ["README.md"] + %w[knowledgebase shell].flat_map do |directory|
    Dir.glob(File.join(ROOT, directory, "**", "*.md")).map do |path|
      path.delete_prefix("#{ROOT}/")
    end
  end
end

rendered = {}
markdown_files.each do |relative_path|
  source = File.read(File.join(ROOT, relative_path))
  html = Kramdown::Document.new(source, input: "GFM").to_html
  ids = html.scan(/\bid="([^"]+)"/).flatten.to_set
  rendered[relative_path] = [html, ids]
end

SEARCH_INDEX.fetch("docs").each do |document|
  next if document.fetch("anchor").empty?

  markdown_path = document.fetch("url").empty? ? "README.md" : document.fetch("url").sub(/\.html$/, ".md")
  ids = rendered.fetch(markdown_path).last
  anchor = document.fetch("anchor").delete_prefix("#")
  abort "Search index anchor #{document.fetch("anchor")} is missing from #{markdown_path}" unless ids.include?(anchor)
end

rendered.each do |path, (html, ids)|
  html.scan(/<a\b[^>]*\bhref="([^"]+)"/).flatten.each do |href|
    next unless href.start_with?("#")

    anchor = href.delete_prefix("#")
    abort "#{path} links to missing rendered anchor ##{anchor}" unless ids.include?(anchor)
  end
end

puts "Rendered Kramdown GFM anchors match the search index and source fragment links (#{rendered.length} Markdown files)."
