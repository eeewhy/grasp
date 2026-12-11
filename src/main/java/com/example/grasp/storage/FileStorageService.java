package com.example.grasp.storage;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.DigestInputStream;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.Set;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import com.example.grasp.exception.BadRequestException;
import com.example.grasp.exception.NotFoundException;
import lombok.extern.slf4j.Slf4j;

/** 업로드 파일을 디스크(app.storage-dir)에 저장하고 꺼내는 서비스 */
@Slf4j
@Service
public class FileStorageService {

    private final Path storageDir;

    public FileStorageService(@Value("${app.storage-dir}") String storageDir) throws IOException {
        this.storageDir = Path.of(storageDir).toAbsolutePath().normalize();
        Files.createDirectories(this.storageDir);
    }

    /** 확장자를 검사하고, 서버가 만든 UUID 이름으로 저장한다 (원래 파일 이름은 경로에 쓰지 않음) */
    public StoredFile store(MultipartFile file, Set<String> allowedExt) {
        if (file == null || file.isEmpty()) {
            throw new BadRequestException("FILE_EMPTY", "파일을 선택하세요.");
        }
        String ext = extensionOf(file.getOriginalFilename());
        if (!allowedExt.contains(ext)) {
            throw new BadRequestException("FILE_EXTENSION",
                    "허용되지 않는 확장자입니다: " + ext + " (허용: " + allowedExt + ")",
                    ext, allowedExt);
        }
        String key = UUID.randomUUID() + "." + ext;
        Path target = storageDir.resolve(key).normalize();
        try {
            MessageDigest sha = MessageDigest.getInstance("SHA-256");
            try (InputStream in = new DigestInputStream(file.getInputStream(), sha)) {
                Files.copy(in, target);
            }
            String hash = HexFormat.of().formatHex(sha.digest());
            log.info("file stored key={} size={} sha256={}", key, file.getSize(), hash.substring(0, 8));
            return new StoredFile(key, file.getSize(), hash);
        } catch (IOException e) {
            throw new UncheckedIOException("파일 저장 실패", e);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** 저장된 파일 읽기 */
    public Resource load(String storageKey) {
        Path path = storageDir.resolve(storageKey).normalize();
        if (!path.startsWith(storageDir) || !Files.exists(path)) {
            throw new NotFoundException("FILE_NOT_FOUND", storageKey);
        }
        return new FileSystemResource(path);
    }

    /** 파일 삭제 (DB 저장 실패 시 되돌리기, 삭제 API에서 사용) */
    public void delete(String storageKey) {
        try {
            Files.deleteIfExists(storageDir.resolve(storageKey).normalize());
        } catch (IOException e) {
            log.warn("file delete failed key={}", storageKey, e);
        }
    }

    public static String extensionOf(String filename) {
        if (filename == null) return "";
        int dot = filename.lastIndexOf('.');
        return dot < 0 ? "" : filename.substring(dot + 1).toLowerCase();
    }
}