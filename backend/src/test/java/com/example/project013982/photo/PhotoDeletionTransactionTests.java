package com.example.project013982.photo;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.AbstractPlatformTransactionManager;
import org.springframework.transaction.support.DefaultTransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

/** Real files and Spring transaction callbacks; the transaction manager here is a test double. */
class PhotoDeletionTransactionTests {
    @TempDir Path directory;
    private static final String KEY = "123e4567-e89b-12d3-a456-426614174000.png";
    private static final String OTHER = "123e4567-e89b-12d3-a456-426614174001.png";
    private PhotoService photos;
    private PhotoCleanupService cleanup;

    @BeforeEach void setup() {
        PhotoRepository repository = mock(PhotoRepository.class);
        PhotoStorage storage = new PhotoStorage(directory.toString());
        cleanup = new PhotoCleanupService(repository, storage, directory.toString());
        photos = new PhotoService(repository, storage, cleanup);
    }

    @Test void commitRemovesOnlyCapturedFilesAfterTheDatabaseCommit() throws Exception {
        Files.writeString(directory.resolve(KEY), "old photo");
        Files.writeString(directory.resolve(OTHER), "other diary");
        List<String> keys = new ArrayList<>(List.of(KEY));
        transaction(() -> assertTrue(Files.exists(directory.resolve(KEY)))).executeWithoutResult(status -> {
            photos.scheduleDeletionCleanup(keys);
            keys.add(OTHER); // Later caller changes must not expand the deletion target.
            assertTrue(Files.exists(directory.resolve(KEY)));
        });
        assertFalse(Files.exists(directory.resolve(KEY)));
        assertEquals("other diary", Files.readString(directory.resolve(OTHER)));
    }

    @Test void rollbackKeepsTheOriginalFile() throws Exception {
        Files.writeString(directory.resolve(KEY), "preserved");
        assertThrows(IllegalStateException.class, () -> transaction(() -> fail("must not commit"))
                .executeWithoutResult(status -> {
                    photos.scheduleDeletionCleanup(List.of(KEY));
                    throw new IllegalStateException("simulated delete failure");
                }));
        assertEquals("preserved", Files.readString(directory.resolve(KEY)));
        assertFalse(Files.exists(directory.resolve(".cleanup-pending")));
    }

    @Test void noTransactionCannotDeleteAnyFiles() throws Exception {
        Files.writeString(directory.resolve(KEY), "preserved");
        assertThrows(IllegalStateException.class, () -> photos.scheduleDeletionCleanup(List.of(KEY)));
        assertEquals("preserved", Files.readString(directory.resolve(KEY)));
    }

    @Test void cleanupFailureIsQueuedAndRetriedWithoutFailingTheCommit() throws Exception {
        // A nonempty directory deterministically makes the OS reject deletion on Windows and macOS.
        Path blocked = Files.createDirectory(directory.resolve(KEY));
        Path child = Files.writeString(blocked.resolve("busy"), "temporary obstruction");
        transaction(() -> {}).executeWithoutResult(status -> photos.scheduleDeletionCleanup(List.of(KEY)));
        assertEquals(List.of(KEY), Files.readAllLines(directory.resolve(".cleanup-pending")));
        Files.delete(child);
        cleanup.retryPending();
        assertFalse(Files.exists(blocked));
        assertFalse(Files.exists(directory.resolve(".cleanup-pending")));
    }

    private TransactionTemplate transaction(Runnable committing) {
        return new TransactionTemplate(new AbstractPlatformTransactionManager() {
            @Override protected Object doGetTransaction() { return new Object(); }
            @Override protected void doBegin(Object transaction, TransactionDefinition definition) { }
            @Override protected void doCommit(DefaultTransactionStatus status) { committing.run(); }
            @Override protected void doRollback(DefaultTransactionStatus status) { }
        });
    }
}
