import SwiftUI
import UIKit
import UniformTypeIdentifiers

// Thannu's share popup. Runs as an iOS share extension: it slides up over the
// app the user is in, saves the link to a collection and closes, without ever
// opening Thannu itself.
//
// Copied over expo-sharing's generated controller by plugins/withSharePopup.js,
// so the class name has to stay the same. It talks to the app through JSON files
// in the shared app group; src/services/sharedInbox.ts is the other side.

// MARK: - Shared files

struct SharedCollection: Codable, Identifiable, Hashable {
  let id: String
  let name: String
  let color: String
  var count: Int

  static let unsorted = SharedCollection(id: "unsorted", name: "Unsorted", color: "#999999", count: 0)
}

private struct CollectionsFile: Codable {
  var ownerId: String?
  var collections: [SharedCollection]
}

private struct PendingShare: Codable {
  struct NewCollection: Codable {
    let id: String
    let name: String
    let color: String
  }

  let url: String
  let collectionId: String
  let newCollection: NewCollection?
  let ownerId: String?
  let createdAt: Double
}

private final class SharedStore {
  private let folder: URL
  private(set) var file: CollectionsFile

  init?() {
    guard
      let group = Bundle.main.object(forInfoDictionaryKey: "AppGroupId") as? String,
      let folder = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group)
    else { return nil }
    self.folder = folder
    let data = try? Data(contentsOf: folder.appendingPathComponent("collections.json"))
    file = data.flatMap { try? JSONDecoder().decode(CollectionsFile.self, from: $0) }
      ?? CollectionsFile(ownerId: nil, collections: [])
    if !file.collections.contains(where: { $0.id == SharedCollection.unsorted.id }) {
      file.collections.insert(.unsorted, at: 0)
    }
  }

  func save(url: URL, to collection: SharedCollection, isNew: Bool) throws {
    let share = PendingShare(
      url: url.absoluteString,
      collectionId: collection.id,
      newCollection: isNew
        ? .init(id: collection.id, name: collection.name, color: collection.color) : nil,
      ownerId: file.ownerId,
      createdAt: Date().timeIntervalSince1970 * 1000
    )
    let inbox = folder.appendingPathComponent("pending-shares", isDirectory: true)
    try FileManager.default.createDirectory(at: inbox, withIntermediateDirectories: true)
    // One file per link, so a save can never overwrite another one.
    try JSONEncoder().encode(share).write(
      to: inbox.appendingPathComponent("\(UUID().uuidString).json"), options: .atomic)

    // Show the change if the user shares again before opening Thannu.
    if let index = file.collections.firstIndex(where: { $0.id == collection.id }) {
      file.collections[index].count += 1
    } else {
      var added = collection
      added.count = 1
      file.collections.append(added)
    }
    try? JSONEncoder().encode(file).write(
      to: folder.appendingPathComponent("collections.json"), options: .atomic)
  }
}

// MARK: - Extension entry point

class ShareIntoViewController: UIViewController, UIAdaptivePresentationControllerDelegate {
  private var didPresent = false

  override func viewDidLoad() {
    super.viewDidLoad()
    view.backgroundColor = .clear
  }

  override func viewDidAppear(_ animated: Bool) {
    super.viewDidAppear(animated)
    guard !didPresent else { return }
    didPresent = true

    Task { @MainActor in
      let url = await findSharedURL()
      presentPopup(url: url)
    }
  }

  private func presentPopup(url: URL?) {
    let popup = SharePopup(url: url, store: SharedStore()) { [weak self] in self?.finish() }
    let host = UIHostingController(rootView: popup)
    host.modalPresentationStyle = .pageSheet
    if let sheet = host.sheetPresentationController {
      sheet.detents = [.medium(), .large()]
      sheet.prefersGrabberVisible = true
      sheet.preferredCornerRadius = 22
    }
    host.presentationController?.delegate = self
    present(host, animated: true)
  }

  // Swiped away without saving.
  func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
    extensionContext?.completeRequest(returningItems: nil)
  }

  private func finish() {
    dismiss(animated: true) { [weak self] in
      self?.extensionContext?.completeRequest(returningItems: nil)
    }
  }

  // MARK: Reading what was shared

  /// Apps share either a link or a caption with a link in it; prefer the link.
  private func findSharedURL() async -> URL? {
    let items = (extensionContext?.inputItems as? [NSExtensionItem]) ?? []
    let providers = items.flatMap { $0.attachments ?? [] }

    for provider in providers where provider.hasItemConformingToTypeIdentifier(UTType.url.identifier) {
      if let url = await loadURL(from: provider), isWebURL(url) { return url }
    }
    for provider in providers where provider.hasItemConformingToTypeIdentifier(UTType.plainText.identifier) {
      if let text = await loadText(from: provider), let url = firstWebURL(in: text) { return url }
    }
    for item in items {
      if let text = item.attributedContentText?.string, let url = firstWebURL(in: text) { return url }
    }
    return nil
  }

  private func loadURL(from provider: NSItemProvider) async -> URL? {
    await withCheckedContinuation { continuation in
      _ = provider.loadObject(ofClass: URL.self) { url, _ in continuation.resume(returning: url) }
    }
  }

  private func loadText(from provider: NSItemProvider) async -> String? {
    await withCheckedContinuation { continuation in
      _ = provider.loadObject(ofClass: String.self) { text, _ in continuation.resume(returning: text) }
    }
  }

  private func isWebURL(_ url: URL) -> Bool {
    ["http", "https"].contains(url.scheme?.lowercased() ?? "") && url.host != nil
  }

  private func firstWebURL(in text: String) -> URL? {
    let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue)
    let range = NSRange(text.startIndex..., in: text)
    return detector?.matches(in: text, range: range).compactMap(\.url).first(where: isWebURL)
  }
}

// MARK: - Popup

private let sun = Color(red: 1, green: 0.82, blue: 0.4)
private let mint = Color(red: 0, green: 0.84, blue: 0.63)
private let newCollectionColors = ["#4C8EEB", "#FE5C89", "#01D6A1", "#A975FF", "#FA7B1E", "#F4C516"]

private struct SharePopup: View {
  let url: URL?
  let store: SharedStore?
  let onFinish: () -> Void

  @State private var savedTo: String?
  @State private var failed = false
  @State private var creating = false
  @State private var newName = ""
  @FocusState private var nameFocused: Bool

  init(url: URL?, store: SharedStore?, onFinish: @escaping () -> Void) {
    self.url = url
    self.store = store
    self.onFinish = onFinish
  }

  private var trimmedName: String { newName.trimmingCharacters(in: .whitespacesAndNewlines) }

  var body: some View {
    Group {
      if let savedTo {
        message(icon: "checkmark", color: mint, title: "Saved to \(savedTo)")
      } else if url == nil {
        message(
          icon: "link", color: sun, title: "No link found",
          detail: "Thannu can save web links. Photos and files are not supported.")
      } else if store == nil || failed {
        message(
          icon: "exclamationmark", color: sun, title: "Could not save",
          detail: "Open Thannu once, then share the link again.")
      } else {
        picker
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .background(Color(uiColor: .systemBackground))
  }

  private var picker: some View {
    VStack(alignment: .leading, spacing: 0) {
      HStack(alignment: .top) {
        VStack(alignment: .leading, spacing: 2) {
          Text("Save to").font(.title2.bold())
          Text(url?.host?.replacingOccurrences(of: "www.", with: "") ?? "")
            .font(.subheadline).foregroundStyle(.secondary).lineLimit(1)
        }
        Spacer()
        Button(action: onFinish) {
          Image(systemName: "xmark").font(.headline).frame(width: 44, height: 44)
        }
        .foregroundStyle(.primary)
        .accessibilityLabel("Close")
      }
      .padding(.horizontal, 20)
      .padding(.top, 24)

      ScrollView {
        LazyVStack(spacing: 0) {
          if creating { newCollectionForm } else { newCollectionButton }
          ForEach(store?.file.collections ?? []) { collection in
            Button { save(to: collection, isNew: false) } label: { row(for: collection) }
              .buttonStyle(.plain)
          }
        }
        .padding(.horizontal, 20)
        .padding(.bottom, 24)
      }
    }
  }

  private var newCollectionButton: some View {
    Button {
      creating = true
      nameFocused = true
    } label: {
      HStack(spacing: 12) {
        tile(color: sun) { Image(systemName: "plus").font(.headline).foregroundStyle(.black) }
        Text("New collection").font(.body.weight(.semibold))
        Spacer()
      }
      .frame(minHeight: 60)
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
  }

  private var newCollectionForm: some View {
    HStack(spacing: 10) {
      TextField("Collection name", text: $newName)
        .focused($nameFocused)
        .submitLabel(.done)
        .onSubmit(createCollection)
        .padding(.horizontal, 14)
        .frame(height: 50)
        .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.primary, lineWidth: 2))
      Button(action: createCollection) {
        Text("Save").font(.body.bold()).foregroundStyle(.black)
          .padding(.horizontal, 18).frame(height: 50)
          .background(sun, in: RoundedRectangle(cornerRadius: 12))
          .overlay(RoundedRectangle(cornerRadius: 12).stroke(Color.primary, lineWidth: 2))
      }
      .disabled(trimmedName.isEmpty)
      .opacity(trimmedName.isEmpty ? 0.5 : 1)
    }
    .padding(.vertical, 8)
  }

  private func row(for collection: SharedCollection) -> some View {
    HStack(spacing: 12) {
      tile(color: Color(hex: collection.color)) {
        Image(systemName: "folder").font(.system(size: 17, weight: .semibold))
          .foregroundStyle(Color.readable(on: collection.color))
      }
      VStack(alignment: .leading, spacing: 1) {
        Text(collection.name).font(.body.weight(.semibold)).lineLimit(1)
        Text(collection.count == 1 ? "1 save" : "\(collection.count) saves")
          .font(.caption).foregroundStyle(.secondary)
      }
      Spacer()
    }
    .frame(minHeight: 60)
    .contentShape(Rectangle())
    .overlay(alignment: .top) { Divider() }
  }

  private func tile<Content: View>(color: Color, @ViewBuilder content: () -> Content) -> some View {
    content()
      .frame(width: 40, height: 40)
      .background(color, in: RoundedRectangle(cornerRadius: 8))
      .overlay(RoundedRectangle(cornerRadius: 8).stroke(Color.primary, lineWidth: 2))
      .accessibilityHidden(true)
  }

  private func message(icon: String, color: Color, title: String, detail: String? = nil) -> some View {
    VStack(spacing: 14) {
      Image(systemName: icon).font(.system(size: 30, weight: .bold)).foregroundStyle(.black)
        .frame(width: 72, height: 72)
        .background(color, in: Circle())
        .overlay(Circle().stroke(Color.primary, lineWidth: 3))
      Text(title).font(.title3.bold()).multilineTextAlignment(.center)
      if let detail {
        Text(detail).font(.subheadline).foregroundStyle(.secondary).multilineTextAlignment(.center)
        Button("Close", action: onFinish).font(.body.bold()).tint(.primary).padding(.top, 6)
      }
    }
    .padding(28)
  }

  private func createCollection() {
    guard !trimmedName.isEmpty else { return }
    let name = String(trimmedName.prefix(40))
    // Typing the name of an existing collection should reuse it.
    if let existing = store?.file.collections.first(where: {
      $0.name.caseInsensitiveCompare(name) == .orderedSame
    }) {
      return save(to: existing, isNew: false)
    }
    let id = "col_\(UUID().uuidString.lowercased().replacingOccurrences(of: "-", with: ""))"
    let color = newCollectionColors.randomElement() ?? "#4C8EEB"
    save(to: SharedCollection(id: id, name: name, color: color, count: 0), isNew: true)
  }

  private func save(to collection: SharedCollection, isNew: Bool) {
    guard let url, savedTo == nil else { return }
    do {
      try store?.save(url: url, to: collection, isNew: isNew)
      UINotificationFeedbackGenerator().notificationOccurred(.success)
      withAnimation { savedTo = collection.name }
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.9, execute: onFinish)
    } catch {
      failed = true
    }
  }
}

// MARK: - Colours

extension Color {
  private static func components(_ hex: String) -> (Double, Double, Double) {
    let value = UInt32(hex.trimmingCharacters(in: CharacterSet(charactersIn: "#")), radix: 16) ?? 0x999999
    return (
      Double((value >> 16) & 255) / 255, Double((value >> 8) & 255) / 255, Double(value & 255) / 255
    )
  }

  fileprivate init(hex: String) {
    let (red, green, blue) = Self.components(hex)
    self.init(red: red, green: green, blue: blue)
  }

  fileprivate static func readable(on hex: String) -> Color {
    let (red, green, blue) = components(hex)
    return 0.299 * red + 0.587 * green + 0.114 * blue > 0.4 ? .black : .white
  }
}
