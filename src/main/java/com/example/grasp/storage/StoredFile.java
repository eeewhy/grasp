package com.example.grasp.storage;

public record StoredFile(String storageKey, long size, String sha256) {
}