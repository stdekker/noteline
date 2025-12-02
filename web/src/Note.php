<?php

class Note {
    private $pdo;
    
    public function __construct($pdo) {
        $this->pdo = $pdo;
    }
    
    /**
     * Get all notes for a user, sorted by created_at DESC (timeline)
     */
    public function getAll($userId, $limit = 100, $offset = 0) {
        $stmt = $this->pdo->prepare(
            'SELECT n.*, GROUP_CONCAT(l.name) as labels
             FROM notes n
             LEFT JOIN note_labels nl ON n.id = nl.note_id
             LEFT JOIN labels l ON nl.label_id = l.id
             WHERE n.user_id = ?
             GROUP BY n.id
             ORDER BY n.created_at DESC
             LIMIT ? OFFSET ?'
        );
        $stmt->execute([$userId, $limit, $offset]);
        return $stmt->fetchAll();
    }
    
    /**
     * Get a single note by ID
     */
    public function getById($noteId, $userId) {
        $stmt = $this->pdo->prepare(
            'SELECT n.*, GROUP_CONCAT(l.name) as labels
             FROM notes n
             LEFT JOIN note_labels nl ON n.id = nl.note_id
             LEFT JOIN labels l ON nl.label_id = l.id
             WHERE n.id = ? AND n.user_id = ?
             GROUP BY n.id'
        );
        $stmt->execute([$noteId, $userId]);
        $note = $stmt->fetch();
        
        if ($note) {
            // Get linked notes
            $note['links'] = $this->getLinks($noteId);
        }
        
        return $note;
    }
    
    /**
     * Create a new note
     */
    public function create($userId, $title, $content, $labels = []) {
        $this->pdo->beginTransaction();
        
        try {
            $stmt = $this->pdo->prepare('INSERT INTO notes (user_id, title, content) VALUES (?, ?, ?)');
            $stmt->execute([$userId, $title, $content]);
            $noteId = $this->pdo->lastInsertId();
            
            // Add labels
            if (!empty($labels)) {
                $this->updateLabels($noteId, $userId, $labels);
            }
            
            $this->pdo->commit();
            return ['success' => true, 'id' => $noteId];
        } catch (Exception $e) {
            $this->pdo->rollBack();
            error_log("Error creating note: " . $e->getMessage());
            return ['success' => false, 'error' => 'Failed to create note'];
        }
    }
    
    /**
     * Update a note
     */
    public function update($noteId, $userId, $title, $content, $labels = []) {
        $this->pdo->beginTransaction();
        
        try {
            $stmt = $this->pdo->prepare('UPDATE notes SET title = ?, content = ? WHERE id = ? AND user_id = ?');
            $stmt->execute([$title, $content, $noteId, $userId]);
            
            // Update labels
            $this->updateLabels($noteId, $userId, $labels);
            
            $this->pdo->commit();
            return ['success' => true];
        } catch (Exception $e) {
            $this->pdo->rollBack();
            error_log("Error updating note: " . $e->getMessage());
            return ['success' => false, 'error' => 'Failed to update note'];
        }
    }
    
    /**
     * Delete a note
     */
    public function delete($noteId, $userId) {
        $stmt = $this->pdo->prepare('DELETE FROM notes WHERE id = ? AND user_id = ?');
        $stmt->execute([$noteId, $userId]);
        return ['success' => true];
    }
    
    /**
     * Search notes using FULLTEXT search
     */
    public function search($userId, $query) {
        $stmt = $this->pdo->prepare(
            'SELECT n.*, GROUP_CONCAT(l.name) as labels,
             MATCH(n.title, n.content) AGAINST(? IN NATURAL LANGUAGE MODE) as relevance
             FROM notes n
             LEFT JOIN note_labels nl ON n.id = nl.note_id
             LEFT JOIN labels l ON nl.label_id = l.id
             WHERE n.user_id = ?
             AND MATCH(n.title, n.content) AGAINST(? IN NATURAL LANGUAGE MODE)
             GROUP BY n.id
             ORDER BY relevance DESC, n.created_at DESC
             LIMIT 50'
        );
        $stmt->execute([$query, $userId, $query]);
        return $stmt->fetchAll();
    }
    
    /**
     * Link two notes together
     */
    public function linkNotes($sourceId, $targetId, $userId) {
        // Verify both notes belong to user
        $stmt = $this->pdo->prepare('SELECT id FROM notes WHERE id IN (?, ?) AND user_id = ?');
        $stmt->execute([$sourceId, $targetId, $userId]);
        
        if ($stmt->rowCount() !== 2) {
            return ['success' => false, 'error' => 'Invalid notes'];
        }
        
        try {
            $stmt = $this->pdo->prepare('INSERT INTO note_links (source_note_id, target_note_id) VALUES (?, ?)');
            $stmt->execute([$sourceId, $targetId]);
            return ['success' => true];
        } catch (PDOException $e) {
            error_log("Error linking notes: " . $e->getMessage());
            return ['success' => false, 'error' => 'Failed to create link'];
        }
    }
    
    /**
     * Get all linked notes for a note
     */
    private function getLinks($noteId) {
        $stmt = $this->pdo->prepare(
            'SELECT n.id, n.title FROM notes n
             INNER JOIN note_links nl ON (nl.target_note_id = n.id AND nl.source_note_id = ?)
             OR (nl.source_note_id = n.id AND nl.target_note_id = ?)
             ORDER BY n.title'
        );
        $stmt->execute([$noteId, $noteId]);
        return $stmt->fetchAll();
    }
    
    /**
     * Update note labels
     */
    private function updateLabels($noteId, $userId, $labels) {
        // Remove existing labels
        $stmt = $this->pdo->prepare('DELETE FROM note_labels WHERE note_id = ?');
        $stmt->execute([$noteId]);
        
        // Add new labels
        foreach ($labels as $labelName) {
            $labelName = trim($labelName);
            if (empty($labelName)) continue;
            
            // Find or create label
            $stmt = $this->pdo->prepare('SELECT id FROM labels WHERE user_id = ? AND name = ?');
            $stmt->execute([$userId, $labelName]);
            $label = $stmt->fetch();
            
            if (!$label) {
                $stmt = $this->pdo->prepare('INSERT INTO labels (user_id, name) VALUES (?, ?)');
                $stmt->execute([$userId, $labelName]);
                $labelId = $this->pdo->lastInsertId();
            } else {
                $labelId = $label['id'];
            }
            
            // Link note to label
            $stmt = $this->pdo->prepare('INSERT INTO note_labels (note_id, label_id) VALUES (?, ?)');
            $stmt->execute([$noteId, $labelId]);
        }
    }
    
    /**
     * Get all labels for a user
     */
    public function getLabels($userId) {
        $stmt = $this->pdo->prepare('SELECT * FROM labels WHERE user_id = ? ORDER BY name');
        $stmt->execute([$userId]);
        return $stmt->fetchAll();
    }
}
